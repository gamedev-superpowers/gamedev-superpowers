# Mouse look

Also called: mouse look, raw input, DPI, CPI, cm/360, polling rate, mouse acceleration, mouse smoothing, yaw and pitch, sensitivity converter, focal length scaling, ADS sensitivity, visuomotor gain.

The mouse already says how far, so turn by that and nothing else. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mouse-look/

## Symptoms

- mouse sensitivity changes with the frame rate
- turning feels floaty or laggy with the mouse
- the camera flips over when I look straight up
- sensitivity is different at another resolution or window size
- aiming down sights is way too fast
- fast flicks fall short
- the game stutters while I move my high polling rate mouse
- the horizon slowly tilts after looking around
- my sensitivity from other games does not match

## Use it when

Any view the player turns with a mouse: first person, over the shoulder, a turret, a free camera. Leave a visible cursor alone: menus and strategy maps should follow the system pointer, with the speed and acceleration the player already set up. Sticks report a position instead of a distance and need different handling.

## Not when

Do not convert counts to angles for a visible cursor, a strategy map or menus. Do not add smoothing to hide stutter: fix frame pacing. Do not change the sensitivity formula of a shipped game without converting saved values.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- degrees per count and sensitivity: how far the view turns for a hand movement
- zoom sensitivity factor: whether a scope keeps the same feel
- mouse smoothing: steadier motion for extra delay
- mouse acceleration, from the game or the system: whether speed changes distance
- where input is read: a fixed physics step adds delay and jitter
- field of view: how large the target is and how fast the picture seems to move
- frame pacing: uneven frames read as a jumpy mouse
- render queue and VSync: delay that no sensitivity fixes
- report handling cost: stutter while a fast mouse moves
- pitch limits: what the player can look at
- camera bob, sway and kick: motion the player did not make

## Shipping bar

What a shipped version does that a first working version leaves out: A separate sensitivity for each zoom level, with a neutral default that keeps the same hand movement for the same distance on the monitor at every zoom.

Signs of the first-try version, to look for in a render or a run:
- Turn speed changes with the frame rate
- One aim multiplier for every scope
- Sensitivity changes with the window size

From [Guide to ADS Sensitivity in Y5S3](https://www.ubisoft.com/en-gb/game/rainbow-six/siege/news-updates/3IMlDGlaRFgdvQNq3BOSFv/null).

## Targets and checks

Feed the same recorded counts at 30, 60 and 240 frames per second and compare the final yaw and pitch: they must match. At sensitivity 2.5 feed 6545 counts and check the view comes back to within 0.03 degrees of where it started. Change resolution and window size and repeat. At two zoom levels feed a small movement and measure how many pixels the picture moves at the center: equal with the tangent ratio. Move a mouse at 1000 Hz and higher while logging frame times. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Turn the camera from relative mouse counts. Lock the cursor, add every motion report of the frame into one vector, and apply it once per rendered frame, after input is read and before the camera is used. Never multiply it by delta time. Keep yaw and pitch as two numbers, wrap yaw, clamp pitch to plus or minus 89 degrees, and rebuild the rotation from them. Degrees per count = user sensitivity x 0.022, default sensitivity 2.5. When the field of view narrows, multiply by tan(current/2) / tan(base/2), and offer a per-zoom multiplier on top. Offer invert Y. Leave smoothing and acceleration off by default. Accept decimal sensitivity, save it, and show the centimeters per full turn for the player's DPI: 360 / degrees per count / DPI x 2.54.

- **Unity:** With the Input System read Mouse.current.delta, or a Value action bound to <Mouse>/delta, in Update. It already accumulates the frame's reports, so no Time.deltaTime. Set Cursor.lockState to CursorLockMode.Locked. Put the stick on its own action, because only the stick value is multiplied by time.
- **Unreal:** With Enhanced Input bind a 2D axis action to Mouse XY and feed AddControllerYawInput and AddControllerPitchInput. Look at Enable Mouse Smoothing and Enable FOV Scaling in the input settings. FOV scaling multiplies by the angle itself, which is not the tangent ratio, so turn it off when you scale for zoom in code. Do not put the Scale By Delta Time modifier on the mouse. Pitch limits are ViewPitchMin and ViewPitchMax on the PlayerCameraManager.
- **Godot:** Set Input.mouse_mode to Input.MOUSE_MODE_CAPTURED and add InputEventMouseMotion.screen_relative in _unhandled_input, not relative, which follows the stretch settings. Turn Input.use_accumulated_input off only if every report matters, and keep that handler cheap. Use 4.7.2 or later for high polling rate mice on Windows. Rotate the body for yaw and a child pivot for pitch, and clamp the pivot.
- **Web:** Call canvas.requestPointerLock({ unadjustedMovement: true }) from a click. The option turns off the mouse acceleration of the system. Then add up movementX and movementY from the mousemove events, without delta time. Handle a refused request, and the pointerlockchange event when the player presses Escape: show the pause menu and ask for a click again. Docs: [requestPointerLock](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock).

## Traps

Multiplying mouse movement by the frame time. Keeping only the newest report of the frame, so a fast hand loses distance at low frame rates. Reading the pointer's position, which stops at the screen edge and carries the system's acceleration. Reading the mouse in the fixed physics step. A turn speed that changes with the window size. One sensitivity multiplier for every scope. Smoothing turned on by default.

## In VR

The headset owns the view: never let the mouse tilt or pitch it. If a mouse or stick turns the player, turn the whole rig around the vertical axis, in snaps by default.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Achieving better mouse input in Godot 4: The perfect camera controller](https://yosoyfreeman.github.io/article/godot/tutorial/achieving-better-mouse-input-in-godot-4-the-perfect-camera-controller) (Yo Soy Freeman, 2023). Why mouse movement never gets multiplied by the frame time, and the traps between the device and the camera.
- [Quake III Arena source: cl_input.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/client/cl_input.c) (id Software, 2005, CL_MouseMove). A shipped mouse path in one short function: counts, optional averaging, sensitivity, zoom scale, angle.
- [Source SDK 2013: in_mouse.cpp](https://raw.githubusercontent.com/ValveSoftware/source-sdk-2013/master/src/game/client/in_mouse.cpp) (Valve, 2013). Raw input, the 0.022 yaw factor and the smoothing switch that is off by default.
- [Guide to ADS Sensitivity in Y5S3](https://www.ubisoft.com/en-gb/game/rainbow-six/siege/news-updates/3IMlDGlaRFgdvQNq3BOSFv/null) (Ubisoft, Rainbow Six Siege, 2020, Getting Technical). A studio on the two ways to carry sensitivity into a scope, and why it moved to matching screen distance.
- [KovaaK's Sensitivity Matcher](https://www.kovaak.com/sensitivity-matcher/) (KovaaK, 2020). How games turn counts into degrees with different hidden factors, and how to convert between them.
- [Taking Advantage of High-Definition Mouse Movement](https://learn.microsoft.com/en-us/windows/win32/dxtecharts/taking-advantage-of-high-dpi-mouse-movement) (Microsoft, 2020). Which of the Windows mouse APIs keeps the mouse's full precision for a camera.
- [Fixing high polling rate mice on Windows in Godot](https://godotengine.org/article/fixing-high-polling-rate-mice-on-windows/) (Godot Engine, 2026). What goes wrong when thousands of reports arrive per second, with frame rates before and after the fix.
- [InputEventMouseMotion](https://docs.godotengine.org/en/stable/classes/class_inputeventmousemotion.html) (Godot Engine, 2025). Which movement value stays the same at every window size.
