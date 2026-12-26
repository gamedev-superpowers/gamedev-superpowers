# Learned motion matching

Also called: LMM, learned projector, stepper, decompressor, neural motion matching, motion database memory, Inference Engine, Sentis, NNE, ONNX.

Replace a growing motion library with three small neural networks. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/learned-motion-matching/

## Symptoms

- motion matching database takes too much memory
- learned controller looks right for a moment and then slides or drifts
- feet drift on turns the training data did not have
- motion matching no longer fits on console or mobile

## Use it when

Build plain motion matching first, and tune it until people like it. Move to the learned version when the pose database no longer fits in memory. In the 2020 paper a walking database went from 52.1 MB to 5.3 MB. The bill was time: 197 microseconds per frame instead of 9, and about 15 hours of training. A small database gained almost nothing (12.3 to 10.7 MB). Ordinary animation compression already shrinks poses about five times, so try that first.

## Not when

Do not start here. Keep the searchable database while clips still change every day, when you must be able to say which recorded frame is on screen, or when it holds less than about 20 minutes of motion. For memory alone, compress the poses and prune the features first. Do not train on data whose license forbids your use: the capture set behind the reference code is non-commercial.

## Targets and checks

Replay the same recorded stick input through both controllers. Assert that total memory is below the database it replaces, networks included, and that time per frame fits the budget (the paper needed about 0.2 ms on one core). On held-out clips feed the stepper its own output for 100 frames and plot the error: it must level off. Average joint error should be a few centimeters at most (the paper reports 1.4 cm), and planted feet should move under 5 cm/s after the foot lock. Then ask for speeds and turns outside the training range and check that the pose stays human: joint angles inside limits, no foot below ground. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Start from a working motion matching controller and its database, and keep it as the reference. Train three small networks offline: a decompressor (features plus 32 learned values to a full pose, 3 layers), a stepper (this frame's features to the next frame's, 4 layers, trained on windows of 20 frames) and a projector (a query to the nearest entry, 6 layers, trained with noise of several sizes). The paper used 512 units with ReLU, batches of 32, a learning rate of 0.001 decayed by 0.99 every 1,000 steps, and up to 500,000 steps. At runtime run the projector every 10 frames, and the stepper and decompressor every frame, then inertialize the change and lock planted feet with IK. Hold out whole clips for testing. You can ship the decompressor alone, with the search kept as it is: it saves part of the memory for less time. Report bytes, time per frame, rollout error and foot sliding against the reference.

- **Unity:** Nothing built in. Run the networks with the Inference Engine package (com.unity.ai.inference, formerly Sentis), which loads ONNX files, or write the few matrix products as a Burst job. Compare the decoded joints with the pose from your database on the same frame.
- **Unreal:** Pose Search is the reference, and it has no learned mode. Load the networks through the Neural Network Engine (NNE), which the docs mark as Beta, and profile them apart from the animation graph. Try the ACL codecs on the database first.
- **Godot:** Nothing built in. Port the forward pass from nnet.h in Holden's repository, under 200 lines of C++, to a GDExtension, and write the pose from a SkeletonModifier3D.

## Traps

A low average one-step error can hide drift over a long rollout. Test repeated steps, abrupt reversals and requests outside training coverage. Every change to the clips or to the matching weights means training again, so finish tuning first. The feet drift by a centimeter or so even when all goes well, so keep a foot lock at the end.

## In VR

Use it for the legs of remote avatars, as with plain motion matching. The local head and hands come from tracking. Test sudden changes of direction, which players make more often in a headset than a recorded actor did.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Learned Motion Matching](https://theorangeduck.com/page/learned-motion-matching) (Daniel Holden, Oussama Kanoun, Maksym Perepichka, Tiberiu Popa, 2020). Follow the training objectives for projection, stepping and decompression.
- [Motion-Matching (Learned Motion Matching example)](https://github.com/orangeduck/Motion-Matching) (Daniel Holden, 2021). A small C++ and raylib implementation you can read in an afternoon: the 27-value feature vector, feature weights, bounding-box search acceleration, 0.1 s search timer and inertialization are all in controller.cpp and database.h.
- [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1023280/Motion-Matching-and-The-Road) (Simon Clavet (Ubisoft Montreal), 2016). The talk that introduced motion matching to games: the For Honor team's declarative approach, capturing 5 to 10 minutes of running and finding the frame that matches the current pose and the future plan. Free to watch on GDC Vault.
- [Far Cry 6 – How AI Helped Animate Yara’s Hero](https://www.ubisoft.com/en-us/game/far-cry/far-cry-6/news-updates/27176jslYNMPt7vBfCaRQ1/far-cry-6-how-ai-helped-animate-yaras-hero) (Ubisoft interviewing Olivier Pomarez and Raphael Saint-Pierre, 2022). Compare the cost of the motion database in Far Cry 6 with the learned alternative Ubisoft was researching. The developers explicitly separate the prototype from the shipped game.
