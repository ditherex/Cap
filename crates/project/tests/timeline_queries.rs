use cap_project::{
    TimelineConfiguration, TimelineMarker, TimelineSegment, transcription_ranges_cover,
};

#[test]
fn bulk_marker_and_caption_queries_match_individual_scans_on_edited_timelines() {
    let empty: TimelineConfiguration = serde_json::from_value(serde_json::json!({
        "segments": [],
        "zoomSegments": [],
    }))
    .unwrap();
    let mut state = 0x7d27_2525_a64a_7b7bu64;
    let mut sample = |count: usize| {
        state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
        ((state >> 32) as usize) % count
    };
    let mut markers: Vec<_> = (0..64).map(|_| TimelineMarker::new(0, 0.)).collect();
    for case in 0..4096 {
        let count = 2 + sample(47);
        let mut timeline = empty.clone();
        timeline
            .segments
            .resize_with(count, TimelineSegment::default);
        for (i, clip) in timeline.segments.iter_mut().enumerate() {
            clip.recording_clip = (i / 12) as u32;
            clip.start = (i % 12) as f64 * 2.;
            clip.end = clip.start
                + match sample(12) {
                    0 if case % 5 == 0 => 2.5,
                    1 if case % 3 == 0 => 0.0000001,
                    2 if case % 7 == 0 => 0.,
                    3 => 1.5,
                    _ => 2.,
                };
            clip.timescale = [0.2, 0.5, 1., 1.5, 2., 5.][sample(6)];
        }
        if case % 2 == 0 {
            for i in 0..count {
                timeline.segments.swap(i, sample(count));
            }
        }
        for marker in &mut markers {
            let clip = &timeline.segments[sample(count)];
            marker.recording_clip = clip.recording_clip;
            marker.time = match sample(13) {
                0 => f64::NAN,
                1 => f64::INFINITY,
                2 => clip.start,
                3 => clip.end,
                4 => clip.start + 1e-6,
                5 => clip.end - 1e-6,
                6 => clip.end + 1e-6,
                7 => clip.end + 1.00001e-6,
                8 => clip.start - 1e-6,
                _ => sample(24000) as f64 / 1000.,
            };
        }
        let mut expected: Vec<_> = markers
            .iter()
            .enumerate()
            .filter_map(|(i, m)| {
                timeline
                    .output_time_for_source(m.recording_clip, m.time)
                    .map(|v| (i, v))
            })
            .collect();
        expected.sort_by(|(i, a), (j, b)| a.total_cmp(b).then(i.cmp(j)));
        let actual = timeline.place_markers(&markers);
        assert_eq!(expected.len(), actual.len());
        for ((i, time), placed) in expected.iter().zip(actual) {
            assert_eq!(
                (*i, time.to_bits()),
                (placed.index, placed.time.to_bits()),
                "case {case}"
            );
        }
        let source: Vec<_> = timeline
            .segments
            .iter()
            .map(|clip| clip.start..clip.end)
            .collect();
        let required: Vec<_> = (0..sample(20))
            .map(|_| {
                let range = &source[sample(count)];
                if sample(8) == 0 {
                    range.start..range.end + 0.001
                } else {
                    range.clone()
                }
            })
            .collect();
        assert_eq!(
            transcription_ranges_cover(&source, &required),
            required.iter().all(|range| source
                .iter()
                .any(|s| s.start <= range.start && s.end >= range.end))
        );
    }
}
