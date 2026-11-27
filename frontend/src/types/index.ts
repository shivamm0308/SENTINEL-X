export interface User {
  id: string;
  email: string;
  username: string;
  full_name?: string;
  role: 'admin' | 'analyst';
  auth_provider?: string;
  is_active: boolean;
  created_at: string;
  last_login?: string;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  source_port?: number;
  destination_port?: number;
  protocol: string;
  event_type: string;
  is_threat: boolean;
  threat_type: string;
  risk_score: number;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  confidence: number;
  rf_score: number;
  lr_score: number;
  if_score: number;
  shap_available: boolean;
}

export interface SHAPContribution {
  feature: string;
  value: number;
  shap_value: number;
}

export interface SHAPExplanation {
  available: boolean;
  base_value?: number;
  feature_contributions?: Record<string, number>;
  top_positive?: SHAPContribution[];
  top_negative?: SHAPContribution[];
  analyst_narrative?: string;
  reason?: string;
}

export interface Incident {
  id: string;
  incident_code: string;
  title: string;
  description?: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'In Progress' | 'Contained' | 'Resolved' | 'Closed';
  risk_score: number;
  assigned_analyst?: string;
  source_ip?: string;
  destination_ip?: string;
  recommended_steps?: string[];
  created_at: string;
  updated_at: string;
  event_count: number;
}

export interface AnalystNote {
  id: string;
  incident_id: string;
  author_name: string;
  note: string;
  created_at: string;
}

export interface EvidenceObject {
  id: string;
  incident_id?: string;
  filename: string;
  file_size_bytes: number;
  mime_type: string;
  original_sha256: string;
  last_verified_sha256: string;
  integrity_status: string;
  custody_notes?: string;
  created_by: string;
  created_at: string;
  last_verified_at: string;
}

export interface AuditEvent {
  id: string;
  sequence_number: number;
  username: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  details?: Record<string, any>;
  ip_address: string;
  timestamp: string;
  previous_hash: string;
  record_hash: string;
}

export interface ModelMetrics {
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  pr_auc: number;
  fpr: number;
  confusion_matrix: {
    tn: number;
    fp: number;
    fn: number;
    tp: number;
  };
  train_size: number;
  test_size: number;
  weights: Record<string, number>;
  individual_models: Record<string, number>;
}

export interface SOCMetrics {
  total_events: number;
  processed_events: number;
  detected_threats: number;
  critical_incidents: number;
  severity_distribution: Record<string, number>;
  threat_trends: Array<{ time: string; events: number; threats: number }>;
  model_performance: Record<string, any>;
  is_demo_data: boolean;
}

