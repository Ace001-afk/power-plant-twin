// The GLB loader is an ES module that imports 'three'. This hands it the copy of Three.js the page
// already loaded, so there is only one. If the Three.js version changes, check this list against the loader's imports.
export const {
 AnimationClip, Bone, Box3, BufferAttribute, BufferGeometry, ClampToEdgeWrapping,
 Color, ColorManagement, DirectionalLight, DoubleSide, FileLoader, Float32BufferAttribute,
 FrontSide, Group, ImageBitmapLoader, InstancedBufferAttribute, InstancedMesh, InterleavedBuffer,
 InterleavedBufferAttribute, Interpolant, InterpolateDiscrete, InterpolateLinear, Line, LineBasicMaterial,
 LineLoop, LineSegments, LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, LinearSRGBColorSpace,
 Loader, LoaderUtils, Material, MathUtils, Matrix4, Mesh,
 MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, NearestFilter, NearestMipmapLinearFilter,
 NearestMipmapNearestFilter, NumberKeyframeTrack, Object3D, OrthographicCamera, PerspectiveCamera, PointLight,
 Points, PointsMaterial, PropertyBinding, Quaternion, QuaternionKeyframeTrack, RepeatWrapping,
 SRGBColorSpace, Skeleton, SkinnedMesh, Sphere, SpotLight, Texture,
 TextureLoader, TriangleFanDrawMode, TriangleStripDrawMode, TrianglesDrawMode, Vector2, Vector3,
 VectorKeyframeTrack
}=window.THREE;
