use wb04_vertex::component;

const MESH: [f32; 7] = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0];

#[test]
fn reads_components() {
    assert_eq!(component(&MESH, 3, 0, 1), Some(2.0));
    assert_eq!(component(&MESH, 3, 1, 2), Some(6.0));
}

#[test]
fn refuses_bad_requests() {
    assert_eq!(component(&MESH, 3, 0, 3), None, "component 3 belongs to the next vertex");
    assert_eq!(component(&MESH, 3, 2, 0), None, "vertex 2 is incomplete");
    assert_eq!(component(&MESH, 0, 0, 0), None, "a stride of 0 has no components");
    assert_eq!(component(&[], 3, 0, 0), None);
}
