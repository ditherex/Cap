use cap_gpui_kernels::{
    mask_cache::{MaskFrame, MaskRequest, should_cancel_mask_build},
    screenshot::{Redaction, blend_rect_premultiplied, demultiply, premultiply},
};
use cap_project::{
    TimelineConfiguration, TimelineMarker, TimelineSegment, transcription_ranges_cover,
};
use std::{hint::black_box, time::Instant};

fn measure<T>(name: &str, size: usize, mut run: impl FnMut() -> T) {
    let mut batch = 1;
    loop {
        let start = Instant::now();
        for _ in 0..batch {
            black_box(run());
        }
        if start.elapsed().as_millis() >= 10 {
            break;
        }
        batch *= 2;
    }
    let start = Instant::now();
    for _ in 0..batch {
        black_box(run());
    }
    println!("{name},{size},{batch},{}", start.elapsed().as_nanos());
}

fn timeline(n: usize) -> TimelineConfiguration {
    TimelineConfiguration {
        segments: (0..n)
            .map(|i| TimelineSegment {
                recording_clip: 0,
                start: i as f64 * 2.,
                end: i as f64 * 2. + 1.75,
                timescale: 1.,
                ..Default::default()
            })
            .collect(),
        transitions: vec![],
        zoom_segments: vec![],
        scene_segments: vec![],
        mask_segments: vec![],
        text_segments: vec![],
        caption_segments: vec![],
        keyboard_segments: vec![],
        audio_segments: vec![],
        style_segments: vec![],
        image_segments: vec![],
        shape_segments: vec![],
        camera3d_segments: vec![],
    }
}

fn keyboard(n: usize) {
    use cap_project::{
        KeyPressEvent, KeyboardData, KeyboardEvents, KeyboardSettings, ProjectConfiguration,
        RecordingMeta, group_key_events, synchronize_legacy_keyboard,
    };
    let dir = std::env::temp_dir().join(format!("cap-keybench-{}-{n}", std::process::id()));
    std::fs::create_dir(&dir).unwrap();
    let path = dir.join("recording-meta.json");
    std::fs::write(&path, r#"{"pretty_name":"legacy","segments":[{"display":{"path":"display.mp4","fps":30,"start_time":0.0},"keyboard":"keyboard.bin"}],"cursors":{}}"#).unwrap();
    let meta = RecordingMeta::load_for_project(&dir).unwrap();
    let events = KeyboardEvents {
        presses: (0..n)
            .map(|i| KeyPressEvent {
                key: "a".into(),
                key_code: "KeyA".into(),
                down: true,
                time_ms: i as f64 * 2000. + 250.,
            })
            .collect(),
    };
    let mut track = timeline(n);
    track.keyboard_segments = group_key_events(&events, 500., 800., true, true);
    assert_eq!(track.keyboard_segments.len(), n);
    for (i, key) in track.keyboard_segments.iter_mut().enumerate() {
        key.color_override = Some(format!("#{:06x}", i));
    }
    let project = ProjectConfiguration {
        timeline: Some(track),
        keyboard: Some(KeyboardData {
            settings: KeyboardSettings {
                show_typing: true,
                show_special_keys: true,
                linger_duration: 0.8,
                ..Default::default()
            },
        }),
        ..Default::default()
    };
    let log = dir.join("keyboard.bin");
    for case in ["missing-log", "saved-log"] {
        if case == "saved-log" {
            events.write_to_file(&log).unwrap();
        }
        let run = || {
            let mut p = project.clone();
            synchronize_legacy_keyboard(black_box(&meta), &mut p);
            p
        };
        let migrated = run().timeline.unwrap().keyboard_segments;
        assert_eq!(migrated.len(), n);
        for (i, key) in migrated.iter().enumerate() {
            assert_eq!(key.start.to_bits(), (i as f64 * 1.75 + 0.25).to_bits());
            assert_eq!(key.color_override, Some(format!("#{:06x}", i)));
        }
        measure(case, n, run);
    }
    std::fs::remove_file(log).unwrap();
    std::fs::remove_file(path).unwrap();
    std::fs::remove_dir(dir).unwrap();
}

fn main() {
    for frequency in [0.3_f32, 0.9, 1.5] {
        measure("grain", (frequency * 1000.).round() as usize, || {
            cap_gpui_kernels::texture::noise_texture_bgra(374, 112, black_box(frequency))
        });
    }
    for n in [32, 512, 2048, 4096] {
        keyboard(n);
    }
    for n in [8, 256, 1024, 4096] {
        let mut timeline = timeline(n);
        let source: Vec<_> = timeline.segments.iter().map(|s| s.start..s.end).collect();
        let required: Vec<_> = source
            .iter()
            .map(|s| s.start + 0.125..s.end - 0.125)
            .collect();
        measure("coverage", n, || {
            transcription_ranges_cover(black_box(&source), black_box(&required))
        });
        let markers: Vec<_> = (0..n)
            .step_by(4)
            .map(|i| TimelineMarker::new(0, i as f64 * 2. + 0.5))
            .collect();
        measure("markers", n, || {
            black_box(&timeline).place_markers(black_box(&markers))
        });
        timeline.segments.reverse();
        measure("reordered", n, || {
            black_box(&timeline).place_markers(black_box(&markers))
        });
    }
    for n in [4, 32, 128, 512] {
        let prev: Vec<_> = (0..n)
            .map(|i| MaskRequest {
                id: format!("{i:032x}"),
                frame: MaskFrame {
                    revision: 1,
                    size: (3840, 2160),
                    content: [0; 4],
                    padding: 0,
                    crop: None,
                },
                region: (i as u32 * 4, 4, 32, 24),
                pixelate: false,
                level: 16_f64.to_bits(),
                redaction: Redaction::Legacy,
                seed: 0,
            })
            .collect();
        let mut next = prev.clone();
        next[n / 2].region.0 += 1;
        measure("mask-drag", n, || {
            should_cancel_mask_build(black_box(&prev), black_box(&next))
        });
    }
    let mut canvas = vec![255; 1920 * 1080 * 4];
    for alpha in [255, 128] {
        measure("glyphs", alpha, || {
            for i in 0..32768 {
                blend_rect_premultiplied(
                    black_box(&mut canvas),
                    (1920, 1080),
                    black_box(((i % 1024) as f64 + 0.3, (i / 1024) as f64 + 0.7)),
                    black_box((1, 1)),
                    black_box([53, 119, 201, alpha as u8]),
                );
            }
        });
    }
    for mode in ["opaque", "border", "sparse", "late", "mixed", "hashed"] {
        let pixels: Vec<_> = (0..3840 * 2160)
            .flat_map(|i| {
                if mode == "hashed" {
                    let v = (i as u32).wrapping_mul(0x9e3779b9);
                    let v = (v ^ (v >> 16)).wrapping_mul(0x85ebca6b);
                    return (v ^ (v >> 13)).to_le_bytes();
                }
                let a = match mode {
                    "sparse" if i % 100 == 0 => i as u8,
                    "late" if i == 3840 * 2160 - 1 => 128,
                    "border" if i % 3840 < 16 || i % 3840 >= 3824 => 92,
                    "mixed" => (i * 37) as u8,
                    _ => 255,
                };
                [i as u8, (i * 71) as u8, (i * 97) as u8, a]
            })
            .collect();
        let mut work = pixels.clone();
        for (op, f) in [
            ("premul", premultiply as fn(&mut [u8])),
            ("demul", demultiply),
        ] {
            let mut elapsed = 0;
            for k in 0..6 {
                work.copy_from_slice(&pixels);
                let start = Instant::now();
                f(black_box(&mut work));
                if k >= 2 {
                    elapsed += start.elapsed().as_nanos();
                }
                black_box(&work);
            }
            println!("{op}-{mode},3840,4,{elapsed}");
        }
    }
}
