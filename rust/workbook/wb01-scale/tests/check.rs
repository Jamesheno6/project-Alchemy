use wb01_scale::scale;

#[test]
fn known_values() {
    assert_eq!(scale(200, 3, 4), 150);
    assert_eq!(scale(103, 3, 4), 77);
    assert_eq!(scale(255, 9, 1), 255);
}

#[test]
fn every_input_matches_exact_arithmetic() {
    for p in 0..=255u32 {
        for n in 1..=9u32 {
            for d in 1..=9u32 {
                let want = (p * n / d).min(255) as u8;
                assert_eq!(scale(p as u8, n as u8, d as u8), want, "scale({p}, {n}, {d})");
            }
        }
    }
}
