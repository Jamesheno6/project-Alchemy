use wb05_axpy::{VecError, axpy};

#[test]
fn moves_a_point() {
    let mut p = [1.0, 2.0, 3.0];
    axpy(2.0, &[0.5, 0.0, -1.0], &mut p).unwrap();
    assert_eq!(p, [2.0, 2.0, 1.0]);
}

#[test]
fn steps_against_a_gradient() {
    let mut w = [1.0, -1.0];
    axpy(-0.5, &[2.0, 4.0], &mut w).unwrap();
    assert_eq!(w, [0.0, -3.0]);
}

#[test]
fn mismatch_changes_nothing() {
    let mut y = [1.0, 2.0];
    assert_eq!(axpy(1.0, &[1.0], &mut y), Err(VecError::LengthMismatch { x: 1, y: 2 }));
    assert_eq!(y, [1.0, 2.0]);
}
