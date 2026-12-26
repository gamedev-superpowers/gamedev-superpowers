# Cameras and projection

Also called: FOV, orthographic camera, perspective projection, frustum.

Keep tiles the same size or make the road narrow into the distance. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/camera-projection/

## Symptoms

- map tiles shrink in the distance
- objects near the edge of the screen look stretched
- the same FOV number looks different in another engine
- view looks zoomed in on ultrawide or portrait screens

## Not when

Do not fake a map with a narrow lens far away: distant tiles still come out smaller. Do not add a second camera for markers over visible actors. Project the point with the existing one (Unity WorldToScreenPoint, Unreal ProjectWorldToScreen, Godot unproject_position).

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Field of view: how much fits, how small distant targets get and how far the edges stretch.
- Camera distance: the size of near objects relative to far ones.
- Locked axis: which side gains or loses view when the window changes shape.
- Orthographic span: the scale of a map, with no effect on relative size.
- Camera pitch: how much of the ground and horizon shows, often mistaken for a field of view problem.
- Near and far planes: clipping and depth precision, not framing.

## Targets and checks

Measure two equal upright targets at twice the view depth. Expect half the perspective height and equal orthographic heights. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use a perspective camera for a view with depth and an orthographic one where size must not change with distance. Start from a vertical field of view of about 60 degrees. Convert a horizontal value with vertical = 2 * atan(tan(horizontal / 2) / aspect), so 90 degrees at 16:9 is about 59 degrees vertical. For a map, set the orthographic span to tiles shown times tile size. On resize keep the vertical value in landscape and the horizontal one in portrait. Expose both controls separately.

- **Unity:** Camera.fieldOfView is the vertical angle. An orthographic camera shows 2 * orthographicSize world units from top to bottom.
- **Unreal:** CameraComponent FieldOfView is the horizontal angle and OrthoWidth the horizontal span. The Aspect Ratio Axis Constraint decides which axis keeps its value when the window changes shape.
- **Godot:** Camera3D.fov is vertical while keep_aspect is KEEP_HEIGHT, the default. In orthogonal mode size is the full span on that axis, not half of it as in Unity.

## Traps

Changing the field of view when you meant to move the camera. Walking closer makes the near robot grow faster than the far one, while zooming from a fixed spot scales both together. Matching only the size of the foreground object, which leaves a background that no longer fits.

## In VR

Keep headset projections supplied by the runtime. Test lens changes on a monitor.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Projective Camera Models](https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models) (Pharr, Jakob and Humphreys). Compare the origins and directions of camera rays for both projections.
- [Camera3D](https://docs.godotengine.org/en/stable/classes/class_camera3d.html) (Godot contributors). Try the projection modes and inspect which axis keeps its field of view.
- [WebGL model view projection](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_model_view_projection) (MDN contributors). Follow one vertex through a working WebGL example.
- [Projection Matrix Tricks](https://terathon.com/gdc07_lengyel.pdf) (Eric Lengyel (Terathon Software), 2007). Slides that take the projection matrix apart and then change it: a far plane at infinity, a depth offset without polygon offset, and a near plane tilted to clip against any plane.

Shipped games:

- **Portal (2007)**: Portal's team drew the scene again from a virtual camera and used a clip plane to cut away everything behind the exit portal. Lengyel's paper, a general method that does not describe Portal's code, gets the same cut by moving the camera's near plane onto the portal. Portal rendered two levels of recursion and faked the next from the last frame. [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf)
