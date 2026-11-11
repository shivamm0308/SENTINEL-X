import os
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, List, Optional
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.metrics import (
    precision_score, recall_score, f1_score, roc_auc_score,
    precision_recall_curve, auc, confusion_matrix
)
import shap

from app.core.config import settings

# Canonical network features aligned with UNSW-NB15 / Netflow
CANONICAL_FEATURES = [
    "dur", "spkts", "dpkts", "sbytes", "dbytes", "rate", 
    "sttl", "dttl", "sload", "dload", "sloss", "dloss",
    "sinpkt", "dinpkt", "sjit", "djit", "swin", "dwin",
    "tcprtt", "synack", "ackdat", "ct_state_ttl", "ct_srv_src"
]

class ThreatDetectionEngine:
    def __init__(self, model_dir: str = settings.MODELS_DIR):
        self.model_dir = model_dir
        os.makedirs(self.model_dir, exist_ok=True)
        self.scaler: Optional[StandardScaler] = None
        self.rf_model: Optional[RandomForestClassifier] = None
        self.lr_model: Optional[LogisticRegression] = None
        self.if_model: Optional[IsolationForest] = None
        self.explainer: Optional[Any] = None
        self.is_trained: bool = False
        self.weights = {"rf": 0.50, "lr": 0.25, "if": 0.25}
        self.feature_names = CANONICAL_FEATURES
        self.last_metrics: Dict[str, Any] = {}
        
        self._load_persisted_models()

    def _get_paths(self):
        return {
            "scaler": os.path.join(self.model_dir, "scaler.joblib"),
            "rf": os.path.join(self.model_dir, "rf_model.joblib"),
            "lr": os.path.join(self.model_dir, "lr_model.joblib"),
            "if": os.path.join(self.model_dir, "if_model.joblib"),
        }

    def _load_persisted_models(self):
        paths = self._get_paths()
        if all(os.path.exists(p) for p in paths.values()):
            try:
                self.scaler = joblib.load(paths["scaler"])
                self.rf_model = joblib.load(paths["rf"])
                self.lr_model = joblib.load(paths["lr"])
                self.if_model = joblib.load(paths["if"])
                # Init SHAP explainer on RF tree
                self.explainer = shap.TreeExplainer(self.rf_model)
                self.is_trained = True
            except Exception as e:
                print(f"[Engine] Warning: Could not load existing models: {e}")
                self.is_trained = False

    def generate_synthetic_unsw_dataset(self, n_samples: int = 1200, attack_ratio: float = 0.35) -> pd.DataFrame:
        """
        Generates clean synthetic benchmark data reflecting UNSW-NB15 statistical distribution.
        Clearly tagged as SYNTHETIC.
        """
        np.random.seed(42)
        n_attacks = int(n_samples * attack_ratio)
        n_normal = n_samples - n_attacks

        # Normal traffic distributions
        normal_data = {
            "dur": np.random.exponential(scale=0.5, size=n_normal),
            "spkts": np.random.poisson(lam=10, size=n_normal) + 1,
            "dpkts": np.random.poisson(lam=12, size=n_normal) + 1,
            "sbytes": np.random.normal(loc=1200, scale=400, size=n_normal).clip(64, 15000),
            "dbytes": np.random.normal(loc=3500, scale=1200, size=n_normal).clip(64, 50000),
            "rate": np.random.uniform(5.0, 50.0, size=n_normal),
            "sttl": np.random.choice([64, 128, 254], size=n_normal, p=[0.7, 0.25, 0.05]),
            "dttl": np.random.choice([64, 128, 254], size=n_normal, p=[0.7, 0.25, 0.05]),
            "sload": np.random.exponential(scale=10000, size=n_normal),
            "dload": np.random.exponential(scale=25000, size=n_normal),
            "sloss": np.random.poisson(lam=0.2, size=n_normal),
            "dloss": np.random.poisson(lam=0.1, size=n_normal),
            "sinpkt": np.random.exponential(scale=20.0, size=n_normal),
            "dinpkt": np.random.exponential(scale=18.0, size=n_normal),
            "sjit": np.random.exponential(scale=5.0, size=n_normal),
            "djit": np.random.exponential(scale=4.0, size=n_normal),
            "swin": np.full(n_normal, 255),
            "dwin": np.full(n_normal, 255),
            "tcprtt": np.random.uniform(0.001, 0.050, size=n_normal),
            "synack": np.random.uniform(0.0005, 0.025, size=n_normal),
            "ackdat": np.random.uniform(0.0005, 0.025, size=n_normal),
            "ct_state_ttl": np.random.choice([0, 1, 2], size=n_normal, p=[0.05, 0.85, 0.1]),
            "ct_srv_src": np.random.poisson(lam=2, size=n_normal) + 1,
            "label": np.zeros(n_normal, dtype=int),
            "attack_cat": ["Normal"] * n_normal
        }

        # Attack traffic distributions (elevated rates, abnormal bytes/TTL, high loss)
        attack_types = ["Exploits", "Fuzzers", "DoS", "Reconnaissance", "Generic"]
        chosen_attacks = np.random.choice(attack_types, size=n_attacks, p=[0.3, 0.25, 0.2, 0.15, 0.1])
        
        attack_data = {
            "dur": np.random.exponential(scale=3.5, size=n_attacks),
            "spkts": np.random.poisson(lam=85, size=n_attacks) + 10,
            "dpkts": np.random.poisson(lam=15, size=n_attacks),
            "sbytes": np.random.normal(loc=18000, scale=8000, size=n_attacks).clip(500, 250000),
            "dbytes": np.random.normal(loc=1200, scale=800, size=n_attacks).clip(0, 20000),
            "rate": np.random.uniform(120.0, 1800.0, size=n_attacks),
            "sttl": np.random.choice([31, 62, 254], size=n_attacks, p=[0.4, 0.4, 0.2]),
            "dttl": np.random.choice([29, 60, 252], size=n_attacks, p=[0.5, 0.3, 0.2]),
            "sload": np.random.exponential(scale=150000, size=n_attacks),
            "dload": np.random.exponential(scale=5000, size=n_attacks),
            "sloss": np.random.poisson(lam=6.5, size=n_attacks),
            "dloss": np.random.poisson(lam=3.2, size=n_attacks),
            "sinpkt": np.random.exponential(scale=2.0, size=n_attacks),
            "dinpkt": np.random.exponential(scale=1.5, size=n_attacks),
            "sjit": np.random.exponential(scale=65.0, size=n_attacks),
            "djit": np.random.exponential(scale=45.0, size=n_attacks),
            "swin": np.random.choice([0, 255], size=n_attacks, p=[0.3, 0.7]),
            "dwin": np.random.choice([0, 255], size=n_attacks, p=[0.4, 0.6]),
            "tcprtt": np.random.uniform(0.080, 0.650, size=n_attacks),
            "synack": np.random.uniform(0.040, 0.350, size=n_attacks),
            "ackdat": np.random.uniform(0.040, 0.300, size=n_attacks),
            "ct_state_ttl": np.random.choice([0, 2, 3], size=n_attacks, p=[0.2, 0.5, 0.3]),
            "ct_srv_src": np.random.poisson(lam=18, size=n_attacks) + 5,
            "label": np.ones(n_attacks, dtype=int),
            "attack_cat": chosen_attacks
        }

        df_normal = pd.DataFrame(normal_data)
        df_attack = pd.DataFrame(attack_data)
        df = pd.concat([df_normal, df_attack], ignore_index=True).sample(frac=1.0, random_state=42).reset_index(drop=True)
        return df

    def train_models(self, df: pd.DataFrame, label_col: str = "label", weights: Optional[Dict[str, float]] = None) -> Dict[str, Any]:
        if weights:
            self.weights = weights
            
        # Ensure canonical features are present
        X = df[[col for col in self.feature_names if col in df.columns]].copy()
        for col in self.feature_names:
            if col not in X.columns:
                X[col] = 0.0
        X = X[self.feature_names]

        y = df[label_col].values.astype(int)

        # Split 80/20 with stratification to prevent data leakage and preserve class distribution
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.20, random_state=42, stratify=y
        )

        # Scale features
        self.scaler = StandardScaler()
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_test_scaled = self.scaler.transform(X_test)

        # 1. Random Forest
        self.rf_model = RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1)
        self.rf_model.fit(X_train_scaled, y_train)

        # 2. Logistic Regression
        self.lr_model = LogisticRegression(max_iter=1000, random_state=42)
        self.lr_model.fit(X_train_scaled, y_train)

        # 3. Isolation Forest: Train exclusively on normal traffic samples when available
        normal_mask = (y_train == 0)
        X_train_normal = X_train_scaled[normal_mask] if np.sum(normal_mask) > 10 else X_train_scaled
        self.if_model = IsolationForest(contamination=0.15, random_state=42, n_jobs=-1)
        self.if_model.fit(X_train_normal)

        # Evaluate Individual and Hybrid Models on held-out test split
        rf_probs = self.rf_model.predict_proba(X_test_scaled)[:, 1]
        lr_probs = self.lr_model.predict_proba(X_test_scaled)[:, 1]
        
        # Invert Isolation Forest score: negative outlier score becomes anomaly risk probability (0 to 1)
        if_raw = self.if_model.score_samples(X_test_scaled)
        # Normalize if_raw to [0, 1] range: lower score_samples means more anomalous
        if_norm = (if_raw.max() - if_raw) / (if_raw.max() - if_raw.min() + 1e-8)

        # Hybrid Ensemble Weighted Score
        hybrid_scores = (
            self.weights["rf"] * rf_probs +
            self.weights["lr"] * lr_probs +
            self.weights["if"] * if_norm
        )
        y_pred = (hybrid_scores >= 0.50).astype(int)

        # Real test metrics
        prec = float(precision_score(y_test, y_pred, zero_division=0))
        rec = float(recall_score(y_test, y_pred, zero_division=0))
        f1 = float(f1_score(y_test, y_pred, zero_division=0))
        roc_auc = float(roc_auc_score(y_test, hybrid_scores))
        
        pr_prec, pr_rec, _ = precision_recall_curve(y_test, hybrid_scores)
        pr_auc = float(auc(pr_rec, pr_prec))

        cm = confusion_matrix(y_test, y_pred)
        tn, fp, fn, tp = cm.ravel()
        fpr = float(fp / (fp + tn)) if (fp + tn) > 0 else 0.0

        # SHAP Explainer Initialization
        try:
            self.explainer = shap.TreeExplainer(self.rf_model)
        except Exception as e:
            print(f"[SHAP] TreeExplainer init warning: {e}")
            self.explainer = None

        self.is_trained = True
        
        paths = self._get_paths()
        joblib.dump(self.scaler, paths["scaler"])
        joblib.dump(self.rf_model, paths["rf"])
        joblib.dump(self.lr_model, paths["lr"])
        joblib.dump(self.if_model, paths["if"])

        metrics = {
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "roc_auc": round(roc_auc, 4),
            "pr_auc": round(pr_auc, 4),
            "fpr": round(fpr, 4),
            "confusion_matrix": {
                "tn": int(tn), "fp": int(fp),
                "fn": int(fn), "tp": int(tp)
            },
            "train_size": len(X_train),
            "test_size": len(X_test),
            "weights": self.weights,
            "individual_models": {
                "random_forest_auc": round(float(roc_auc_score(y_test, rf_probs)), 4),
                "logistic_regression_auc": round(float(roc_auc_score(y_test, lr_probs)), 4),
                "isolation_forest_auc": round(float(roc_auc_score(y_test, if_norm)), 4)
            }
        }
        self.last_metrics = metrics
        return metrics

    def predict_sample(self, raw_features: Dict[str, Any]) -> Dict[str, Any]:
        if not self.is_trained:
            # Auto-bootstrap synthetic training if first run
            df_synth = self.generate_synthetic_unsw_dataset(n_samples=1000)
            self.train_models(df_synth)

        row = [raw_features.get(f, 0.0) for f in self.feature_names]
        X = pd.DataFrame([row], columns=self.feature_names)
        X_scaled = self.scaler.transform(X)

        rf_prob = float(self.rf_model.predict_proba(X_scaled)[0, 1])
        lr_prob = float(self.lr_model.predict_proba(X_scaled)[0, 1])
        
        if_score_raw = float(self.if_model.score_samples(X_scaled)[0])
        # Map raw isolation score roughly around standard normal bounds
        # typical score_samples is in [-0.7, -0.4]; lower = anomaly
        if_prob = float(np.clip((-if_score_raw - 0.45) / 0.35, 0.0, 1.0))

        hybrid_score = (
            self.weights["rf"] * rf_prob +
            self.weights["lr"] * lr_prob +
            self.weights["if"] * if_prob
        )
        risk_score = round(hybrid_score * 100.0, 2)
        is_threat = hybrid_score >= 0.50

        # Severity triage
        if risk_score >= 85.0:
            severity = "Critical"
        elif risk_score >= 65.0:
            severity = "High"
        elif risk_score >= 40.0:
            severity = "Medium"
        else:
            severity = "Low"

        confidence = round(max(hybrid_score, 1.0 - hybrid_score), 4)

        # Compute SHAP explanation
        shap_explanation = self._explain_prediction(X_scaled, raw_features)

        return {
            "is_threat": is_threat,
            "risk_score": risk_score,
            "severity": severity,
            "confidence": confidence,
            "rf_score": round(rf_prob, 4),
            "lr_score": round(lr_prob, 4),
            "if_score": round(if_prob, 4),
            "shap_explanation": shap_explanation
        }

    def _explain_prediction(self, X_scaled: np.ndarray, raw_features: Dict[str, Any]) -> Dict[str, Any]:
        if self.explainer is None:
            return {
                "available": False,
                "reason": "SHAP TreeExplainer not initialized for current model."
            }

        try:
            # TreeExplainer on Random Forest
            shap_values = self.explainer.shap_values(X_scaled)
            
            # Format handling for binary classifier output (class 1 values)
            if isinstance(shap_values, list):
                # Binary classification list [class_0, class_1]
                vals = shap_values[1][0]
                base_val = float(self.explainer.expected_value[1]) if isinstance(self.explainer.expected_value, list) else float(self.explainer.expected_value)
            elif hasattr(shap_values, "values") and len(shap_values.values.shape) > 1:
                vals = shap_values.values[0, :, 1] if shap_values.values.shape[-1] == 2 else shap_values.values[0]
                base_val = float(shap_values.base_values[0, 1]) if shap_values.base_values.ndim > 1 else float(shap_values.base_values[0])
            elif len(shap_values.shape) == 3: # (samples, features, classes)
                vals = shap_values[0, :, 1]
                base_val = float(self.explainer.expected_value[1])
            else:
                vals = shap_values[0]
                base_val = float(self.explainer.expected_value)

            feature_contributions = {}
            for fname, v in zip(self.feature_names, vals):
                feature_contributions[fname] = round(float(v), 5)

            # Sort features by absolute contribution
            sorted_by_abs = sorted(feature_contributions.items(), key=lambda x: abs(x[1]), reverse=True)
            
            positive_contribs = [
                {"feature": k, "value": raw_features.get(k, 0), "shap_value": v}
                for k, v in sorted_by_abs if v > 0
            ][:5]

            negative_contribs = [
                {"feature": k, "value": raw_features.get(k, 0), "shap_value": v}
                for k, v in sorted_by_abs if v < 0
            ][:5]

            # Generate natural language analyst summary
            summary = self._generate_analyst_narrative(positive_contribs, negative_contribs)

            return {
                "available": True,
                "base_value": round(base_val, 4),
                "feature_contributions": feature_contributions,
                "top_positive": positive_contribs,
                "top_negative": negative_contribs,
                "analyst_narrative": summary
            }

        except Exception as e:
            return {
                "available": False,
                "reason": f"SHAP computation failed: {str(e)}"
            }

    def _generate_analyst_narrative(self, positive: List[Dict[str, Any]], negative: List[Dict[str, Any]]) -> str:
        if not positive and not negative:
            return "Event displays nominal baseline network telemetry. Minimal deviation observed."

        top_drivers = ", ".join([f"'{item['feature']}' (SHAP +{item['shap_value']:.3f})" for item in positive[:3]])
        inhibitors = ", ".join([f"'{item['feature']}' (SHAP {item['shap_value']:.3f})" for item in negative[:2]])
        
        narrative = f"Prediction is primarily driven towards malicious risk by anomalous {top_drivers}."
        if inhibitors:
            narrative += f" Mitigating factors lowering the composite score include {inhibitors}."
        return narrative

# Global Singleton Instance
threat_engine = ThreatDetectionEngine()

