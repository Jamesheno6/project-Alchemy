use wb02_clamp::adjust;

#[test]
fn edges() {
    assert_eq!(adjust(10, -30), 0);
    assert_eq!(adjust(250, 30), 255);
    assert_eq!(adjust(0, 0), 0);
    assert_eq!(adjust(255, i32::MAX), 255);
    assert_eq!(adjust(0, i32::MIN), 0);
}

#[test]
fn all_pixels() {
    for p in 0..=255u8 {
        for c in -300..=300 {
            assert_eq!(i32::from(adjust(p, c)), (i32::from(p) + c).max(0).min(255), "adjust({p}, {c})");
        }
    }
}
