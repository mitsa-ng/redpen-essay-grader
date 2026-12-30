use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{Method, StatusCode},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::{Arc, RwLock},
    time::{SystemTime, UNIX_EPOCH},
};
use tower_http::cors::{Any, CorsLayer};
use uuid::Uuid;

pub const DEFAULT_BRIDGE_PORT: u16 = 47832;
pub const EXTENSION_TIMEOUT_MS: u64 = 75_000;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AiProvider {
    Chatgpt,
    Claude,
    Gemini,
}

impl AiProvider {
    pub fn build_url(&self, job_id: &str) -> String {
        match self {
            AiProvider::Chatgpt => format!("https://chatgpt.com/?essay_grader_job={job_id}"),
            AiProvider::Claude => format!("https://claude.ai/new?essay_grader_job={job_id}"),
            AiProvider::Gemini => format!("https://gemini.google.com/app?essay_grader_job={job_id}"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GradingJob {
    pub job_id: String,
    pub provider: AiProvider,
    pub prompt: String,
    pub image_base64: String,
    pub image_mime_type: String,
    pub image_name: String,
    pub auto_submit: bool,
    pub status: String,
    pub status_message: Option<String>,
    pub raw_response: Option<String>,
    pub created_at_ms: u64,
    pub updated_at_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateJobRequest {
    pub provider: AiProvider,
    pub prompt: String,
    pub image_base64: String,
    pub image_mime_type: String,
    pub image_name: String,
    #[serde(default = "default_auto_submit")]
    pub auto_submit: bool,
}

fn default_auto_submit() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobStatusUpdate {
    pub status: String,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobResultPayload {
    pub raw_response: String,
    pub source_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionPing {
    pub version: Option<String>,
    pub browser: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BridgeStatus {
    pub running: bool,
    pub port: u16,
    pub extension_connected: bool,
    pub extension_last_seen_ms: Option<u64>,
    pub extension_version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobEvent {
    pub job_id: String,
    pub status: String,
    pub message: Option<String>,
    pub raw_response: Option<String>,
}

pub type EventCallback = Arc<dyn Fn(JobEvent) + Send + Sync>;

#[derive(Clone)]
pub struct BridgeState {
    pub port: u16,
    jobs: Arc<RwLock<HashMap<String, GradingJob>>>,
    extension_last_seen_ms: Arc<RwLock<Option<u64>>>,
    extension_version: Arc<RwLock<Option<String>>>,
    on_event: Option<EventCallback>,
}

impl BridgeState {
    pub fn new(port: u16, on_event: Option<EventCallback>) -> Self {
        Self {
            port,
            jobs: Arc::new(RwLock::new(HashMap::new())),
            extension_last_seen_ms: Arc::new(RwLock::new(None)),
            extension_version: Arc::new(RwLock::new(None)),
            on_event,
        }
    }

    pub fn create_job(&self, req: CreateJobRequest) -> GradingJob {
        let now = now_ms();
        let job = GradingJob {
            job_id: Uuid::new_v4().to_string(),
            provider: req.provider,
            prompt: req.prompt,
            image_base64: req.image_base64,
            image_mime_type: req.image_mime_type,
            image_name: req.image_name,
            auto_submit: req.auto_submit,
            status: "queued".to_string(),
            status_message: Some("等待瀏覽器擴充功能接收圖片與評分標準".to_string()),
            raw_response: None,
            created_at_ms: now,
            updated_at_ms: now,
        };
        let mut guard = self.jobs.write().expect("jobs lock poisoned");
        // Keep only the latest 30 jobs in memory so base64 payloads stay bounded.
        if guard.len() >= 30 {
            if let Some(oldest_id) = guard
                .values()
                .min_by_key(|j| j.created_at_ms)
                .map(|j| j.job_id.clone())
            {
                guard.remove(&oldest_id);
            }
        }
        guard.insert(job.job_id.clone(), job.clone());
        job
    }

    pub fn get_job(&self, job_id: &str) -> Option<GradingJob> {
        let guard = self.jobs.read().expect("jobs lock poisoned");
        guard.get(job_id).cloned()
    }

    pub fn update_status(&self, job_id: &str, update: JobStatusUpdate) -> Option<GradingJob> {
        let updated = {
            let mut guard = self.jobs.write().expect("jobs lock poisoned");
            let job = guard.get_mut(job_id)?;
            job.status = update.status.clone();
            job.status_message = update.message.clone();
            job.updated_at_ms = now_ms();
            job.clone()
        };
        self.emit(JobEvent {
            job_id: updated.job_id.clone(),
            status: updated.status.clone(),
            message: updated.status_message.clone(),
            raw_response: None,
        });
        Some(updated)
    }

    pub fn complete_job(&self, job_id: &str, payload: JobResultPayload) -> Option<GradingJob> {
        let updated = {
            let mut guard = self.jobs.write().expect("jobs lock poisoned");
            let job = guard.get_mut(job_id)?;
            job.status = "completed".to_string();
            job.status_message = Some("已自動收到 AI 批改結果".to_string());
            job.raw_response = Some(payload.raw_response.clone());
            job.updated_at_ms = now_ms();
            job.clone()
        };
        self.emit(JobEvent {
            job_id: updated.job_id.clone(),
            status: updated.status.clone(),
            message: updated.status_message.clone(),
            raw_response: updated.raw_response.clone(),
        });
        Some(updated)
    }

    pub fn record_ping(&self, ping: ExtensionPing) {
        *self.extension_last_seen_ms.write().expect("ping lock poisoned") = Some(now_ms());
        if let Some(version) = ping.version {
            *self.extension_version.write().expect("version lock poisoned") = Some(version);
        }
    }

    pub fn status(&self) -> BridgeStatus {
        let last_seen = *self.extension_last_seen_ms.read().expect("ping lock poisoned");
        let version = self.extension_version.read().expect("version lock poisoned").clone();
        let connected = last_seen
            .map(|ts| now_ms().saturating_sub(ts) <= EXTENSION_TIMEOUT_MS)
            .unwrap_or(false);
        BridgeStatus {
            running: true,
            port: self.port,
            extension_connected: connected,
            extension_last_seen_ms: last_seen,
            extension_version: version,
        }
    }

    fn emit(&self, event: JobEvent) {
        if let Some(cb) = &self.on_event {
            cb(event);
        }
    }
}

pub fn build_router(state: BridgeState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers(Any);

    Router::new()
        .route("/api/health", get(handle_health))
        .route("/api/ping", post(handle_ping))
        .route("/api/jobs", post(handle_create_job))
        .route("/api/jobs/:id", get(handle_get_job))
        .route("/api/jobs/:id/status", post(handle_update_status))
        .route("/api/jobs/:id/result", post(handle_submit_result))
        // Allow essay images up to 25 MB (base64 encoded)
        .layer(DefaultBodyLimit::max(35 * 1024 * 1024))
        .layer(cors)
        .with_state(state)
}

async fn handle_health(State(state): State<BridgeState>) -> Json<BridgeStatus> {
    Json(state.status())
}

async fn handle_ping(
    State(state): State<BridgeState>,
    Json(payload): Json<ExtensionPing>,
) -> Json<BridgeStatus> {
    state.record_ping(payload);
    Json(state.status())
}

async fn handle_create_job(
    State(state): State<BridgeState>,
    Json(req): Json<CreateJobRequest>,
) -> (StatusCode, Json<GradingJob>) {
    let job = state.create_job(req);
    (StatusCode::CREATED, Json(job))
}

async fn handle_get_job(
    State(state): State<BridgeState>,
    Path(id): Path<String>,
) -> Result<Json<GradingJob>, StatusCode> {
    state
        .get_job(&id)
        .map(Json)
        .ok_or(StatusCode::NOT_FOUND)
}

async fn handle_update_status(
    State(state): State<BridgeState>,
    Path(id): Path<String>,
    Json(update): Json<JobStatusUpdate>,
) -> Result<Json<GradingJob>, StatusCode> {
    state
        .update_status(&id, update)
        .map(Json)
        .ok_or(StatusCode::NOT_FOUND)
}

async fn handle_submit_result(
    State(state): State<BridgeState>,
    Path(id): Path<String>,
    Json(payload): Json<JobResultPayload>,
) -> Result<Json<GradingJob>, StatusCode> {
    state
        .complete_job(&id, payload)
        .map(Json)
        .ok_or(StatusCode::NOT_FOUND)
}

pub async fn start_bridge_server(state: BridgeState) -> Result<(), String> {
    let addr = format!("127.0.0.1:{}", state.port);
    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .map_err(|e| format!("無法綁定本機橋接埠 {addr}: {e}"))?;
    let router = build_router(state);
    axum::serve(listener, router)
        .await
        .map_err(|e| format!("本機橋接伺服器異常停止: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    #[test]
    fn provider_urls_contain_job_id() {
        assert_eq!(
            AiProvider::Chatgpt.build_url("abc-123"),
            "https://chatgpt.com/?essay_grader_job=abc-123"
        );
        assert_eq!(
            AiProvider::Claude.build_url("abc-123"),
            "https://claude.ai/new?essay_grader_job=abc-123"
        );
        assert_eq!(
            AiProvider::Gemini.build_url("abc-123"),
            "https://gemini.google.com/app?essay_grader_job=abc-123"
        );
    }

    #[tokio::test]
    async fn bridge_job_lifecycle_works() {
        let events: Arc<RwLock<Vec<JobEvent>>> = Arc::new(RwLock::new(Vec::new()));
        let events_clone = events.clone();
        let state = BridgeState::new(
            DEFAULT_BRIDGE_PORT,
            Some(Arc::new(move |ev| {
                events_clone.write().unwrap().push(ev);
            })),
        );
        let app = build_router(state.clone());

        // 1. Ping marks extension connected
        let ping_req = Request::builder()
            .method("POST")
            .uri("/api/ping")
            .header("content-type", "application/json")
            .body(Body::from(r#"{"version":"0.1.0","browser":"chrome"}"#))
            .unwrap();
        let ping_res = app.clone().oneshot(ping_req).await.unwrap();
        assert_eq!(ping_res.status(), StatusCode::OK);
        let ping_bytes = ping_res.into_body().collect().await.unwrap().to_bytes();
        let status: BridgeStatus = serde_json::from_slice(&ping_bytes).unwrap();
        assert!(status.extension_connected);
        assert_eq!(status.extension_version.as_deref(), Some("0.1.0"));

        // 2. Create job
        let job = state.create_job(CreateJobRequest {
            provider: AiProvider::Gemini,
            prompt: "Grade this essay".to_string(),
            image_base64: "aGVsbG8=".to_string(),
            image_mime_type: "image/png".to_string(),
            image_name: "essay.png".to_string(),
            auto_submit: true,
        });

        // 3. Extension fetches job
        let get_req = Request::builder()
            .method("GET")
            .uri(format!("/api/jobs/{}", job.job_id))
            .body(Body::empty())
            .unwrap();
        let get_res = app.clone().oneshot(get_req).await.unwrap();
        assert_eq!(get_res.status(), StatusCode::OK);

        // 4. Extension posts result
        let result_req = Request::builder()
            .method("POST")
            .uri(format!("/api/jobs/{}/result", job.job_id))
            .header("content-type", "application/json")
            .body(Body::from(
                r#"{"rawResponse":"{\"annotations\":[]}","sourceUrl":"https://gemini.google.com/app"}"#,
            ))
            .unwrap();
        let result_res = app.clone().oneshot(result_req).await.unwrap();
        assert_eq!(result_res.status(), StatusCode::OK);

        let stored = state.get_job(&job.job_id).unwrap();
        assert_eq!(stored.status, "completed");
        assert_eq!(stored.raw_response.as_deref(), Some(r#"{"annotations":[]}"#));
        assert_eq!(events.read().unwrap().len(), 1);

        // 5. Missing job returns 404
        let missing_req = Request::builder()
            .method("GET")
            .uri("/api/jobs/non-existent")
            .body(Body::empty())
            .unwrap();
        let missing_res = app.oneshot(missing_req).await.unwrap();
        assert_eq!(missing_res.status(), StatusCode::NOT_FOUND);
    }
}
