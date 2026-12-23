//! FiTLY image processor (Rust + Axum).
//!
//! POST /process  (multipart field `file`) -> optimised WebP preview + thumbnail, content hash and
//! dominant colour palette. Runs CPU-heavy decoding/resizing off the async runtime.

use axum::extract::{DefaultBodyLimit, Multipart};
use axum::http::StatusCode;
use axum::response::Json;
use axum::routing::{get, post};
use axum::Router;
use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat};
use serde::Serialize;
use serde_json::{json, Value};
use std::io::Cursor;
use std::net::SocketAddr;
use std::time::Instant;

const MAX_BYTES: usize = 12 * 1024 * 1024;
const PREVIEW_SIDE: u32 = 1600;
const THUMB_W: u32 = 480;
const THUMB_H: u32 = 600;

#[derive(Serialize)]
struct PaletteEntry {
    hex: String,
    share: f64,
}

#[derive(Serialize)]
struct ProcessResponse {
    full_b64: String,
    thumb_b64: String,
    hash: String,
    palette: Vec<PaletteEntry>,
    width: u32,
    height: u32,
    processor: &'static str,
    duration_ms: u64,
}

type ApiError = (StatusCode, Json<Value>);

fn api_error(status: StatusCode, message: &str) -> ApiError {
    (status, Json(json!({ "error": message })))
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let app = Router::new()
        .route("/health", get(health))
        .route("/process", post(process))
        .layer(DefaultBodyLimit::max(MAX_BYTES + 1024 * 1024));
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind processor port");
    println!("fitly-processor listening on {addr}");
    axum::serve(listener, app).await.expect("processor server failed");
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok", "service": "fitly-processor", "processor": "rust" }))
}

async fn process(mut multipart: Multipart) -> Result<Json<ProcessResponse>, ApiError> {
    let mut bytes: Option<Vec<u8>> = None;
    loop {
        match multipart.next_field().await {
            Ok(Some(field)) => {
                if field.name() == Some("file") {
                    match field.bytes().await {
                        Ok(b) => {
                            bytes = Some(b.to_vec());
                            break;
                        }
                        Err(_) => return Err(api_error(StatusCode::BAD_REQUEST, "Could not read the uploaded file.")),
                    }
                }
            }
            Ok(None) => break,
            Err(_) => return Err(api_error(StatusCode::BAD_REQUEST, "Malformed multipart request.")),
        }
    }
    let bytes = match bytes {
        Some(b) if !b.is_empty() => b,
        Some(_) => return Err(api_error(StatusCode::BAD_REQUEST, "The uploaded file is empty.")),
        None => return Err(api_error(StatusCode::BAD_REQUEST, "No `file` field in the request.")),
    };
    if bytes.len() > MAX_BYTES {
        return Err(api_error(StatusCode::PAYLOAD_TOO_LARGE, "The image is larger than 12 MB."));
    }

    let result = tokio::task::spawn_blocking(move || process_bytes(&bytes)).await;
    match result {
        Ok(Ok(response)) => Ok(Json(response)),
        Ok(Err((status, message))) => Err(api_error(status, &message)),
        Err(_) => Err(api_error(StatusCode::INTERNAL_SERVER_ERROR, "Image worker failed.")),
    }
}

fn process_bytes(bytes: &[u8]) -> Result<ProcessResponse, (StatusCode, String)> {
    let started = Instant::now();
    let img = image::load_from_memory(bytes)
        .map_err(|_| (StatusCode::UNSUPPORTED_MEDIA_TYPE, "This file could not be decoded as an image.".to_string()))?;
    let (width, height) = (img.width(), img.height());
    if width < 80 || height < 80 {
        return Err((StatusCode::UNPROCESSABLE_ENTITY, "The image is too small. Use at least 80 x 80 pixels.".to_string()));
    }

    let full = fit_inside(&img, PREVIEW_SIDE);
    let thumb = img.resize_to_fill(THUMB_W, THUMB_H, FilterType::Lanczos3);

    let full_bytes = encode_webp(&full).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;
    let thumb_bytes = encode_webp(&thumb).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;
    let palette = extract_palette(&img);
    let hash = dhash(&img);

    Ok(ProcessResponse {
        full_b64: STANDARD.encode(full_bytes),
        thumb_b64: STANDARD.encode(thumb_bytes),
        hash,
        palette,
        width,
        height,
        processor: "rust",
        duration_ms: started.elapsed().as_millis() as u64,
    })
}

fn fit_inside(img: &DynamicImage, max_side: u32) -> DynamicImage {
    let (w, h) = (img.width(), img.height());
    if w <= max_side && h <= max_side {
        return img.clone();
    }
    let scale = (max_side as f64) / (w.max(h) as f64);
    let nw = ((w as f64 * scale).round() as u32).max(1);
    let nh = ((h as f64 * scale).round() as u32).max(1);
    img.resize_exact(nw, nh, FilterType::Lanczos3)
}

fn encode_webp(img: &DynamicImage) -> Result<Vec<u8>, String> {
    let mut buf = Cursor::new(Vec::new());
    img.write_to(&mut buf, ImageFormat::WebP)
        .map_err(|e| format!("WebP encoding failed: {e}"))?;
    Ok(buf.into_inner())
}

// ---------- colour palette ----------

fn dist2(a: &[f64; 3], b: &[f64; 3]) -> f64 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)
}

fn rgb_to_hex(c: &[f64; 3]) -> String {
    let ch = |v: f64| -> u8 { v.round().clamp(0.0, 255.0) as u8 };
    format!("#{:02x}{:02x}{:02x}", ch(c[0]), ch(c[1]), ch(c[2]))
}

fn hex_to_rgb(hex: &str) -> [f64; 3] {
    let h = hex.trim_start_matches('#');
    let parse = |range: std::ops::Range<usize>| -> f64 {
        u8::from_str_radix(h.get(range).unwrap_or("00"), 16).unwrap_or(0) as f64
    };
    [parse(0..2), parse(2..4), parse(4..6)]
}

fn hex_distance(a: &str, b: &str) -> f64 {
    dist2(&hex_to_rgb(a), &hex_to_rgb(b)).sqrt()
}

fn extract_palette(img: &DynamicImage) -> Vec<PaletteEntry> {
    let small = img.resize_exact(48, 48, FilterType::Triangle).to_rgb8();
    let raw: Vec<[f64; 3]> = small
        .pixels()
        .map(|p| [p[0] as f64, p[1] as f64, p[2] as f64])
        .collect();

    // Estimate the backdrop from edge samples; uniform backdrops are excluded.
    let edge_points: [(u32, u32); 8] = [(0, 0), (47, 0), (0, 47), (47, 47), (24, 0), (24, 47), (0, 24), (47, 24)];
    let mut edge_sum = [0.0f64; 3];
    for (x, y) in edge_points {
        let p = small.get_pixel(x, y);
        for c in 0..3 {
            edge_sum[c] += p[c] as f64;
        }
    }
    let bg = [edge_sum[0] / 8.0, edge_sum[1] / 8.0, edge_sum[2] / 8.0];
    let spread = edge_points
        .iter()
        .flat_map(|(x, y)| {
            let p = small.get_pixel(*x, *y);
            (0..3).map(move |c| (p[c] as f64 - bg[c]).abs())
        })
        .fold(0.0f64, f64::max);
    let uniform_bg = spread < 26.0;

    let filtered: Vec<[f64; 3]> = if uniform_bg {
        raw.iter().cloned().filter(|p| dist2(p, &bg).sqrt() > 46.0).collect()
    } else {
        raw.clone()
    };
    let sample: &[[f64; 3]] = if filtered.len() >= 40 { &filtered } else { &raw };
    if sample.is_empty() {
        return vec![];
    }

    let k = 5usize.min(sample.len());
    let mean = |pts: &[[f64; 3]]| -> [f64; 3] {
        let mut s = [0.0f64; 3];
        for p in pts {
            for c in 0..3 {
                s[c] += p[c];
            }
        }
        [s[0] / pts.len() as f64, s[1] / pts.len() as f64, s[2] / pts.len() as f64]
    };

    // Deterministic seeding: mean, then farthest-point sampling.
    let mut centers: Vec<[f64; 3]> = vec![mean(sample)];
    while centers.len() < k {
        let mut best = sample[0];
        let mut best_d = -1.0f64;
        for p in sample {
            let d = centers.iter().map(|c| dist2(p, c)).fold(f64::INFINITY, f64::min);
            if d > best_d {
                best_d = d;
                best = *p;
            }
        }
        centers.push(best);
    }

    let mut assign = vec![0usize; sample.len()];
    for _ in 0..12 {
        let mut changed = false;
        for (i, p) in sample.iter().enumerate() {
            let mut bi = 0usize;
            let mut bd = f64::INFINITY;
            for (ci, c) in centers.iter().enumerate() {
                let d = dist2(p, c);
                if d < bd {
                    bd = d;
                    bi = ci;
                }
            }
            if assign[i] != bi {
                assign[i] = bi;
                changed = true;
            }
        }
        if !changed {
            break;
        }
        let mut sums = vec![[0.0f64; 3]; centers.len()];
        let mut counts = vec![0usize; centers.len()];
        for (i, p) in sample.iter().enumerate() {
            let ci = assign[i];
            counts[ci] += 1;
            for c in 0..3 {
                sums[ci][c] += p[c];
            }
        }
        for ci in 0..centers.len() {
            if counts[ci] > 0 {
                for c in 0..3 {
                    centers[ci][c] = sums[ci][c] / counts[ci] as f64;
                }
            }
        }
    }

    let mut counts = vec![0usize; centers.len()];
    for &a in &assign {
        counts[a] += 1;
    }
    let total = sample.len() as f64;
    let mut entries: Vec<(String, f64)> = centers
        .iter()
        .enumerate()
        .map(|(i, c)| (rgb_to_hex(c), counts[i] as f64 / total))
        .collect();
    entries.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));

    let mut merged: Vec<(String, f64)> = Vec::new();
    for (hex, share) in entries {
        if let Some(existing) = merged.iter_mut().find(|(h, _)| hex_distance(h, &hex) < 28.0) {
            existing.1 += share;
        } else {
            merged.push((hex, share));
        }
    }
    merged
        .into_iter()
        .filter(|(_, share)| *share >= 0.04)
        .take(5)
        .map(|(hex, share)| PaletteEntry {
            hex,
            share: (share * 1000.0).round() / 1000.0,
        })
        .collect()
}

// ---------- difference hash for duplicate detection ----------

fn dhash(img: &DynamicImage) -> String {
    let gray = img.resize_exact(17, 16, FilterType::Triangle).to_luma8();
    let mut bits: Vec<u8> = Vec::with_capacity(256);
    for y in 0..16u32 {
        for x in 0..16u32 {
            let left = gray.get_pixel(x, y)[0];
            let right = gray.get_pixel(x + 1, y)[0];
            bits.push(if left < right { 1 } else { 0 });
        }
    }
    let mut hex = String::with_capacity(64);
    for chunk in bits.chunks(4) {
        let mut v = 0u8;
        for b in chunk {
            v = (v << 1) | *b;
        }
        hex.push_str(&format!("{v:x}"));
    }
    hex
}
