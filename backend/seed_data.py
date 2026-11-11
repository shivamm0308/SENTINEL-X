import random
from datetime import datetime, timedelta, timezone
from app.database.session import SessionLocal, Base, engine
from app.models.entities import (
    User, SecurityEvent, PredictionDetail, Incident, IncidentEvent, EvidenceObject,
    EvidenceVerificationHistory, ModelRun, AnalystNote
)
from app.security.auth import get_password_hash
from app.security.audit_chain import log_audit_event
from app.ml.engine import threat_engine
from app.services.correlation import correlate_events_into_incidents

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    print("[Seed] Checking existing records...")
    if db.query(User).count() > 0:
        print("[Seed] Database already seeded. Exiting.")
        db.close()
        return

    print("[Seed] Creating default administrative and analyst accounts...")
    admin = User(
        email="admin@sentinel-x.cyber",
        username="admin",
        full_name="Chief Information Security Officer",
        hashed_password=get_password_hash("Admin123!"),
        role="admin",
        is_active=True
    )
    analyst = User(
        email="analyst@sentinel-x.cyber",
        username="analyst",
        full_name="Senior SOC Threat Analyst",
        hashed_password=get_password_hash("Analyst123!"),
        role="analyst",
        is_active=True
    )
    db.add(admin)
    db.add(analyst)
    db.commit()
    db.refresh(admin)
    db.refresh(analyst)

    log_audit_event(
        db, "SYSTEM_INIT", "CORE", "system", None, None,
        {"message": "SENTINEL-X Database initialized with baseline RBAC users."}
    )

    print("[Seed] Training baseline ML models (Random Forest, Logistic Regression, Isolation Forest)...")
    df_synth = threat_engine.generate_synthetic_unsw_dataset(n_samples=1500)
    metrics = threat_engine.train_models(df_synth)

    # Persist baseline model run
    m_run = ModelRun(
        model_name="Hybrid Defense Ensemble (RF + LR + IF)",
        version="v1.0-production",
        dataset_name="UNSW-NB15 Benchmark",
        hyperparameters={"estimators": 100, "contamination": 0.15, "cv": "stratified"},
        metrics=metrics,
        train_size=metrics["train_size"],
        test_size=metrics["test_size"],
        weights=threat_engine.weights,
        is_active=True
    )
    db.add(m_run)
    db.commit()

    print("[Seed] Ingesting simulated telemetry events and computing real SHAP explanations...")
    source_ips = [
        "192.168.1.105", "10.0.4.88", "172.16.20.15", "198.51.100.42",
        "203.0.113.19", "185.220.101.5", "45.154.255.89", "10.0.1.12"
    ]
    dest_ips = [
        "10.0.0.15", "10.0.0.25", "172.16.0.4", "192.168.10.50"
    ]
    attack_cats = ["Exploits", "Fuzzers", "DoS", "Reconnaissance", "Generic"]

    now = datetime.now(timezone.utc)

    # Ingest 40 diverse realistic events
    for i in range(40):
        is_attack_sim = (i % 2 == 0) or (i > 30)
        src = random.choice(source_ips)
        dst = random.choice(dest_ips)
        attack_type = random.choice(attack_cats) if is_attack_sim else "Normal"

        telemetry = {
            "dur": round(random.uniform(2.5, 12.0) if is_attack_sim else random.uniform(0.01, 0.8), 3),
            "spkts": random.randint(50, 400) if is_attack_sim else random.randint(2, 25),
            "dpkts": random.randint(1, 40) if is_attack_sim else random.randint(2, 30),
            "sbytes": random.randint(10000, 85000) if is_attack_sim else random.randint(200, 4500),
            "dbytes": random.randint(0, 1500) if is_attack_sim else random.randint(500, 25000),
            "rate": round(random.uniform(150.0, 2200.0) if is_attack_sim else random.uniform(2.0, 45.0), 2),
            "sttl": random.choice([31, 62, 254]) if is_attack_sim else 64,
            "dttl": random.choice([29, 60, 252]) if is_attack_sim else 64,
            "sload": round(random.uniform(80000, 600000) if is_attack_sim else random.uniform(1000, 25000), 2),
            "dload": round(random.uniform(500, 15000) if is_attack_sim else random.uniform(10000, 95000), 2),
            "sloss": random.randint(2, 12) if is_attack_sim else 0,
            "dloss": random.randint(1, 6) if is_attack_sim else 0,
            "sinpkt": round(random.uniform(0.5, 4.0) if is_attack_sim else random.uniform(5.0, 30.0), 2),
            "dinpkt": round(random.uniform(0.5, 3.0) if is_attack_sim else random.uniform(5.0, 25.0), 2),
            "sjit": round(random.uniform(30.0, 120.0) if is_attack_sim else random.uniform(0.5, 8.0), 2),
            "djit": round(random.uniform(20.0, 90.0) if is_attack_sim else random.uniform(0.5, 6.0), 2),
            "swin": 0 if (is_attack_sim and random.random() > 0.5) else 255,
            "dwin": 0 if (is_attack_sim and random.random() > 0.5) else 255,
            "tcprtt": round(random.uniform(0.12, 0.85) if is_attack_sim else random.uniform(0.005, 0.04), 4),
            "synack": round(random.uniform(0.05, 0.40) if is_attack_sim else random.uniform(0.002, 0.02), 4),
            "ackdat": round(random.uniform(0.05, 0.35) if is_attack_sim else random.uniform(0.002, 0.02), 4),
            "ct_state_ttl": random.choice([2, 3]) if is_attack_sim else 1,
            "ct_srv_src": random.randint(10, 45) if is_attack_sim else random.randint(1, 4),
            "attack_cat": attack_type
        }

        pred = threat_engine.predict_sample(telemetry)
        shap_info = pred.get("shap_explanation", {})

        ev_time = now - timedelta(minutes=(40 - i) * 6)
        ev = SecurityEvent(
            source_ip=src,
            destination_ip=dst,
            source_port=random.randint(1024, 65535),
            destination_port=random.choice([80, 443, 22, 3389, 8080, 53]),
            protocol="TCP",
            event_type="network_traffic",
            raw_payload=telemetry,
            timestamp=ev_time,
            is_threat=pred["is_threat"],
            threat_type=attack_type if pred["is_threat"] else "Normal",
            risk_score=pred["risk_score"],
            severity=pred["severity"],
            confidence=pred["confidence"],
            rf_score=pred["rf_score"],
            lr_score=pred["lr_score"],
            if_score=pred["if_score"]
        )
        db.add(ev)
        db.flush()

        pred_detail = PredictionDetail(
            event_id=ev.id,
            model_version="ensemble_v1.0",
            features_used=telemetry,
            has_shap=shap_info.get("available", False),
            shap_base_value=shap_info.get("base_value"),
            shap_values=shap_info.get("feature_contributions"),
            top_positive_features=shap_info.get("top_positive"),
            top_negative_features=shap_info.get("top_negative"),
            analyst_summary=shap_info.get("analyst_narrative")
        )
        db.add(pred_detail)

    db.commit()
    print("[Seed] Correlating events into Incidents...")
    incidents = correlate_events_into_incidents(db)
    print(f"[Seed] Correlated {len(incidents)} Incidents successfully.")

    if incidents:
        first_inc = incidents[0]
        note = AnalystNote(
            incident_id=first_inc.id,
            user_id=analyst.id,
            author_name="Senior SOC Threat Analyst",
            note="Initial automated triage completed. High packet rate and anomalous TTL confirm active reconnaissance scanning. Border ACL updated."
        )
        db.add(note)
        db.commit()

    print("[Seed] Database seeding completed successfully!")
    db.close()

if __name__ == "__main__":
    seed()

