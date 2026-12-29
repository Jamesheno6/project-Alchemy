use std::{hint::black_box, time::Instant};
use wb06_dot::dot;

fn rows(n: usize) -> (Vec<i32>, Vec<i32>) {
    let mut s = 12345u32;
    let mut next = || {
        s = s.wrapping_mul(1664525).wrapping_add(1013904223);
        (s >> 16) as i32 - 32768
    };
    ((0..n).map(|_| next()).collect(), (0..n).map(|_| next()).collect())
}

#[test]
fn contract() {
    assert_eq!(dot(&[2, -1, 3], &[4, 5, 2]), Some(9));
    assert_eq!(dot(&[], &[]), Some(0));
    assert_eq!(dot(&[1, 2], &[1]), None);
    assert_eq!(dot(&[1], &[1, 2]), None);
    assert_eq!(dot(&[50000], &[50000]), Some(2_500_000_000));
}

#[test]
fn matches_a_wide_reference() {
    for n in [1, 3, 4, 7, 64, 1001] {
        let (a, b) = rows(n);
        let want: i128 = (0..n).map(|i| a[i] as i128 * b[i] as i128).sum();
        assert_eq!(dot(&a, &b).map(i128::from), Some(want), "length {n}");
    }
}

/// Run with: cargo test --release -- --ignored --nocapture
/// Record your CPU and `rustc -V` next to the numbers.
#[test]
#[ignore = "a measurement, not a check"]
fn measure() {
    let (a, b) = rows(1024);
    for _ in 0..2_000 {
        black_box(dot(black_box(&a), black_box(&b)));
    }
    let mut ns: Vec<f64> = (0..101)
        .map(|_| {
            let t = Instant::now();
            for _ in 0..200 {
                black_box(dot(black_box(&a), black_box(&b)));
            }
            t.elapsed().as_nanos() as f64 / 200.0
        })
        .collect();
    ns.sort_by(f64::total_cmp);
    println!("1024 pairs: median {:.0} ns, middle half {:.0} to {:.0} ns", ns[50], ns[25], ns[75]);
}
