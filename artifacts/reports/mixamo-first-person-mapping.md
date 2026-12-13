# Mixamo clips -> first-person movement vocabulary (Phase 8 §2)

Source: `public/models/male_character_animated.glb` (74 clips, FK world positions in metres).
Pelvis/head world trajectories via forward kinematics over the baked tracks;
ranges are peak-to-peak. XZ travel ≈ 0 confirms the in-place bake.

| Clip | Tier | FP vocabulary | Dur s | PelvisY m | PelvisY Δlast m | HeadY m | Pelvis freq Hz (share) | Head freq Hz | Spine01° | Spine02° | Neck° | Head° | XZ travel m |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BracedHangShimmy | primary | ledge-hang | 1.167 | 0.1747 | 0.0 | 0.1632 | 0.857 (0.972) | 0.857 | 2.58 | 2.58 | 0.04 | 24.61 | 0.5322 |
| BracedHangShimmyV2 | secondary | ledge-hang | 1.167 | 0.1734 | -0.0 | 0.1638 | 0.857 (0.967) | 0.857 | 2.54 | 2.54 | 0.04 | 24.61 | 0.5322 |
| BracedHangToCrouch | secondary | ledge-recovery | 1.133 | 1.4698 | 1.38 | 1.8216 | 0.882 (0.673) | 0.882 | 6.06 | 6.06 | 0.04 | 21.86 | 0.5341 |
| BreathingIdle | primary | stationary-breathing | 9.933 | 0.0286 | -0.0 | 0.0283 | 0.403 (0.354) | 0.403 | 2.33 | 2.32 | 0.04 | 5.9 | 0.0 |
| ButtonPushing | primary | interact-reach | 3.233 | 0.0007 | 0.0 | 0.001 | 0.309 (0.778) | 0.619 | 1.08 | 1.08 | 0.04 | 19.34 | 0.0 |
| ChangeDirection | primary | turn | 2.167 | 0.4092 | 0.0 | 0.583 | 0.462 (0.82) | 0.462 | 5.56 | 5.72 | 0.04 | 50.58 | 0.0862 |
| Climbing | primary | climb | 3.833 | 2.0036 | 1.8994 | 2.2608 | 0.261 (0.769) | 0.261 | 29.78 | 29.78 | 0.04 | 75.08 | 3.7201 |
| ClimbingDown | primary | climb-down | 3.433 | 0.1529 | -0.0414 | 0.1232 | 0.291 (0.459) | 0.874 | 19.26 | 19.26 | 0.04 | 31.92 | 0.9593 |
| ClimbingDownV2 | secondary | climb-down | 3.133 | 1.1186 | -0.9589 | 0.6493 | 0.319 (0.825) | 0.319 | 16.52 | 16.52 | 0.04 | 29.81 | 0.599 |
| ClimbingDownWall | secondary | climb-down | 2.0 | 1.291 | -1.2535 | 1.2817 | 0.5 (0.514) | 0.5 | 16.74 | 16.74 | 0.04 | 55.41 | 0.0 |
| ClimbingLadder | primary | ladder | 0.767 | 0.4485 | 0.4485 | 0.4485 | 1.304 (0.555) | 1.304 | 11.0 | 11.0 | 0.04 | 18.08 | 0.0243 |
| ClimbingToTop | primary | ladder-detach | 4.0 | 1.5411 | 1.4724 | 1.5724 | 0.25 (0.728) | 0.25 | 14.48 | 14.48 | 0.04 | 35.32 | 1.2304 |
| ClimbingToTopV2 | secondary | ladder-detach | 4.0 | 1.5411 | 1.4724 | 1.6161 | 0.25 (0.728) | 0.25 | 14.48 | 14.48 | 0.04 | 35.32 | 1.2304 |
| ClimbingUpWall | secondary | climb | 2.0 | 1.1742 | 1.1375 | 1.1651 | 0.5 (0.502) | 0.5 | 13.85 | 13.85 | 0.04 | 55.41 | 0.0 |
| ClimbingV2 | secondary | climb | 1.567 | 0.5315 | 0.5315 | 0.5315 | 0.638 (0.648) | 0.638 | 2.5 | 2.42 | 0.04 | 16.28 | 0.2002 |
| ClimbingV3 | secondary | climb | 2.967 | 1.0486 | 1.0486 | 1.0486 | 0.337 (0.681) | 0.337 | 6.06 | 5.89 | 0.04 | 14.94 | 0.3866 |
| ClimbingV4 | secondary | climb | 3.833 | 1.6045 | 1.4486 | 2.5234 | 0.261 (0.805) | 0.261 | 8.9 | 8.62 | 0.04 | 38.48 | 0.3436 |
| ClimbingV5 | secondary | climb | 2.267 | 0.0919 | -0.0169 | 0.3692 | 0.882 (0.614) | 0.441 | 13.21 | 13.21 | 0.04 | 30.42 | 1.0057 |
| CrouchedToStanding | primary | crouch-up | 0.633 | 0.5043 | 0.4883 | 0.7247 | 1.579 (0.807) | 1.579 | 9.35 | 9.35 | 0.04 | 44.6 | 0.304 |
| CrouchedWalking | primary | crouch-walk | 1.033 | 0.1228 | -0.0 | 0.1232 | 1.935 (0.957) | 1.935 | 3.68 | 3.65 | 0.04 | 5.35 | 1.6054 |
| CrouchingIdle | primary | crouch-idle | 2.5 | 0.0026 | 0.0 | 0.0027 | 0.4 (0.948) | 0.4 | 0.21 | 0.2 | 0.04 | 1.35 | 0.0 |
| FallOver | secondary | stumble | 2.0 | 0.9807 | -0.9807 | 0.9422 | 0.5 (0.754) | 0.5 | 16.24 | 16.24 | 0.04 | 53.71 | 0.8788 |
| Falling | primary | fall | 4.5 | 0.0277 | -0.0 | 0.0393 | 0.889 (0.32) | 0.222 | 3.12 | 3.11 | 0.04 | 5.26 | 0.0 |
| FallingFlatImpact | secondary | landing-hard | 1.567 | 1.9442 | -1.9241 | 1.9114 | 0.638 (0.382) | 0.638 | 3.39 | 3.35 | 0.04 | 58.19 | 0.1306 |
| FallingFromLosingBalance | secondary | stumble | 6.667 | 1.8867 | -1.8806 | 2.605 | 0.15 (0.553) | 0.15 | 7.82 | 7.82 | 0.04 | 54.36 | 3.1139 |
| FallingToLanding | primary | landing | 1.067 | 0.9678 | -0.6007 | 1.1306 | 0.937 (0.705) | 0.937 | 20.78 | 20.78 | 0.04 | 33.41 | 0.0971 |
| FreehangClimb | secondary | ledge-climb | 3.867 | 1.9251 | 1.9251 | 2.1172 | 0.259 (0.504) | 0.259 | 32.68 | 32.68 | 0.04 | 44.31 | 0.5894 |
| GettingHit | secondary | stumble | 4.6 | 0.0711 | 0.0 | 0.3625 | 0.217 (0.839) | 0.217 | 2.67 | 2.66 | 0.04 | 21.8 | 0.0 |
| HardLanding | primary | landing-hard | 2.0 | 0.5142 | 0.0289 | 0.8728 | 0.5 (0.855) | 0.5 | 26.66 | 26.66 | 0.04 | 46.99 | 0.1761 |
| Idle | primary | stationary-idle | 4.0 | 0.0337 | 0.0 | 0.0348 | 0.25 (0.725) | 0.25 | 14.71 | 14.71 | 0.04 | 70.72 | 0.0 |
| Jogging | primary | jog | 2.567 | 0.1349 | -0.0 | 0.1326 | 2.338 (0.915) | 2.338 | 6.05 | 6.05 | 0.04 | 8.96 | 5.2594 |
| Jump | primary | jump | 2.167 | 0.5248 | -0.0 | 0.5715 | 0.923 (0.634) | 0.923 | 4.48 | 4.52 | 0.04 | 43.1 | 0.0 |
| KneelingDown | secondary | posture | 2.767 | 0.7174 | -0.6956 | 0.6128 | 0.361 (0.858) | 0.361 | 28.52 | 28.52 | 0.04 | 46.24 | 0.0162 |
| LeftShimmy | primary | sidle | 1.367 | 0.1147 | 0.0036 | 0.1059 | 0.732 (0.543) | 0.732 | 6.05 | 6.05 | 0.04 | 4.08 | 0.3484 |
| LookAround | primary | stationary-look | 6.333 | 0.0295 | 0.0 | 0.0972 | 0.158 (0.667) | 0.158 | 17.08 | 16.93 | 0.04 | 36.99 | 0.0 |
| LookOverShoulder | primary | stationary-look | 3.767 | 0.1164 | 0.0 | 0.1169 | 0.265 (0.354) | 0.265 | 14.02 | 14.02 | 0.04 | 24.98 | 0.0 |
| LookingThroughFilesLow | primary | inspect-low | 14.4 | 0.6916 | 0.0 | 0.659 | 0.069 (0.792) | 0.069 | 6.09 | 6.13 | 0.04 | 49.9 | 0.0 |
| Opening | secondary | interact-operate | 10.967 | 0.0133 | 0.0 | 0.0119 | 0.182 (0.39) | 0.182 | 3.18 | 3.15 | 0.04 | 8.78 | 0.0 |
| OpeningDoorInwards | primary | interact-door | 6.367 | 0.0879 | -0.0 | 0.1192 | 0.157 (0.798) | 0.157 | 7.83 | 7.89 | 0.04 | 49.52 | 1.7183 |
| PickingUp | primary | interact-pickup | 9.567 | 0.1434 | 0.0004 | 0.8438 | 0.105 (0.795) | 0.105 | 9.9 | 9.82 | 0.04 | 39.99 | 0.041 |
| PullHeavyObject | secondary | interact-pull | 1.1 | 0.0736 | -0.0 | 0.0701 | 0.909 (0.931) | 0.909 | 4.01 | 4.01 | 0.04 | 32.32 | 0.3083 |
| PullHeavyObjectStart | secondary | interact-pull | 1.367 | 0.2106 | -0.1495 | 0.1843 | 0.732 (0.781) | 0.732 | 22.36 | 22.36 | 0.04 | 32.8 | 0.4727 |
| PullHeavyObjectStop | secondary | interact-pull | 1.333 | 0.1833 | 0.1406 | 0.2015 | 0.75 (0.767) | 0.75 | 22.85 | 22.85 | 0.04 | 32.17 | 0.4998 |
| PullingLever | primary | interact-operate | 6.267 | 0.0054 | 0.0 | 0.0112 | 0.16 (0.885) | 0.16 | 3.74 | 3.74 | 0.04 | 48.23 | 0.0 |
| PushStart | secondary | interact-push | 4.733 | 0.3468 | -0.2353 | 0.3455 | 0.211 (0.825) | 0.211 | 22.05 | 22.05 | 0.04 | 30.29 | 1.5205 |
| PushStop | secondary | interact-push | 2.6 | 0.2917 | 0.2214 | 0.3783 | 0.385 (0.864) | 0.385 | 19.7 | 19.7 | 0.04 | 33.24 | 0.8253 |
| Pushing | secondary | interact-push | 2.667 | 0.1107 | 0.0 | 0.109 | 0.75 (0.827) | 0.75 | 2.26 | 2.26 | 0.04 | 4.19 | 1.1581 |
| ReachingDown | primary | inspect-lean | 3.0 | 0.0108 | 0.0 | 0.0656 | 0.333 (0.408) | 0.333 | 14.27 | 14.27 | 0.04 | 37.26 | 0.0 |
| ReachingOut | secondary | interact-reach | 4.0 | 0.0056 | -0.0054 | 0.0027 | 0.25 (0.552) | 0.25 | 1.78 | 1.76 | 0.04 | 26.43 | 0.0248 |
| RightShimmy | primary | sidle | 1.4 | 0.0668 | 0.0 | 0.061 | 1.429 (0.914) | 1.429 | 2.57 | 2.57 | 0.04 | 13.35 | 0.3702 |
| RopeClimb | secondary | climb | 2.6 | 0.5999 | 0.5206 | 0.6404 | 0.385 (0.452) | 0.385 | 13.99 | 13.95 | 0.04 | 22.87 | 0.1855 |
| Rummaging | secondary | interact | 4.833 | 0.0154 | 0.0 | 0.0188 | 0.207 (0.812) | 0.207 | 1.47 | 1.47 | 0.04 | 9.79 | 0.0 |
| Running | primary | run | 0.7 | 0.1108 | -0.0 | 0.0947 | 2.857 (0.912) | 2.857 | 12.35 | 12.35 | 0.04 | 20.41 | 3.4462 |
| RunningToTurn | primary | turn | 2.267 | 0.2597 | 0.0998 | 0.3051 | 0.441 (0.79) | 0.441 | 10.14 | 10.14 | 0.04 | 47.58 | 4.1332 |
| RunningUpStairs | secondary | stairs | 0.6 | 0.4313 | 0.4313 | 0.4313 | 1.667 (0.565) | 1.667 | 4.67 | 4.67 | 0.04 | 10.45 | 0.4736 |
| SearchingFilesHigh | primary | inspect-high | 9.733 | 0.0183 | -0.0 | 0.0348 | 0.205 (0.371) | 0.205 | 4.26 | 4.27 | 0.04 | 22.81 | 0.0 |
| SearchingPockets | secondary | interact | 5.0 | 0.0374 | 0.0 | 0.0905 | 0.2 (0.907) | 0.2 | 8.49 | 8.49 | 0.04 | 63.74 | 0.0 |
| SitToStand | not-relevant | none | 2.267 | 0.4663 | 0.4452 | 0.741 | 0.441 (0.876) | 0.441 | 4.84 | 5.75 | 0.04 | 30.19 | 0.4652 |
| SitToType | not-relevant | none | 1.2 | 0.0063 | 0.0046 | 0.0045 | 0.833 (0.824) | 0.833 | 3.73 | 3.73 | 0.04 | 12.92 | 0.001 |
| SittingIdle | not-relevant | none | 4.3 | 0.0005 | 0.0 | 0.0036 | 0.233 (0.737) | 0.465 | 3.43 | 0.53 | 0.04 | 7.04 | 0.0 |
| SprintToWallClimb | secondary | climb | 1.8 | 2.0915 | 1.8468 | 2.4133 | 0.556 (0.777) | 0.556 | 17.27 | 17.27 | 0.04 | 35.95 | 2.9843 |
| StandToSit | not-relevant | none | 2.233 | 0.5119 | -0.5045 | 0.5208 | 0.448 (0.859) | 0.448 | 27.45 | 14.25 | 0.04 | 56.35 | 0.5336 |
| StandingToCrouched | primary | crouch-down | 0.633 | 0.5318 | -0.519 | 0.3527 | 1.579 (0.765) | 1.579 | 15.39 | 15.39 | 0.04 | 44.46 | 0.2169 |
| StandingUp | primary | crouch-up | 11.4 | 1.0261 | 1.0244 | 0.9931 | 0.088 (0.862) | 0.088 | 14.18 | 14.19 | 0.04 | 79.32 | 0.0558 |
| StandingUpV2 | secondary | crouch-up | 6.067 | 0.9855 | 0.9843 | 0.997 | 0.165 (0.832) | 0.165 | 23.32 | 23.32 | 0.04 | 23.93 | 0.1437 |
| StartClimbingLadder | primary | ladder-attach | 2.033 | 0.8884 | 0.7458 | 0.9957 | 0.492 (0.792) | 0.492 | 10.29 | 10.29 | 0.04 | 60.92 | 0.9962 |
| StartWalking | primary | walk-start | 2.933 | 0.067 | -0.0369 | 0.0605 | 0.341 (0.33) | 1.364 | 5.68 | 5.68 | 0.04 | 12.85 | 2.0151 |
| StopWalking | primary | walk-stop | 3.0 | 0.0553 | 0.035 | 0.0568 | 0.333 (0.867) | 0.333 | 6.28 | 6.28 | 0.04 | 12.86 | 1.1604 |
| TextingWhileStanding | secondary | inspect-device | 23.567 | 0.0052 | -0.0 | 0.008 | 0.042 (0.693) | 0.042 | 3.05 | 3.01 | 0.04 | 40.5 | 0.0 |
| ThrowObject | secondary | interact-throw | 4.867 | 0.21 | 0.0 | 1.0441 | 0.205 (0.477) | 0.411 | 8.53 | 8.58 | 0.04 | 51.38 | 0.0 |
| TypeToSit | not-relevant | none | 0.933 | 0.0 | -0.0 | 0.0095 | 1.071 (0.523) | 1.071 | 4.59 | 0.59 | 0.04 | 7.26 | 0.001 |
| Walking | primary | walk | 1.033 | 0.0781 | -0.0 | 0.0773 | 1.935 (0.969) | 1.935 | 4.48 | 4.48 | 0.04 | 5.61 | 1.8214 |
| WalkingTurn180 | primary | turn | 1.0 | 0.0742 | 0.0 | 0.0804 | 2.0 (0.678) | 2.0 | 9.4 | 9.4 | 0.04 | 41.07 | 0.1295 |
| WalkingUpTheStairs | secondary | stairs | 1.2 | 0.4489 | 0.4489 | 0.4489 | 0.833 (0.609) | 0.833 | 6.67 | 6.64 | 0.04 | 11.03 | 0.4594 |

## Notes per clip

- **BracedHangShimmy** (primary → ledge-hang): hanging shimmy cycle
- **BracedHangShimmyV2** (secondary → ledge-hang): alternate take
- **BracedHangToCrouch** (secondary → ledge-recovery): hang→crouch recovery
- **BreathingIdle** (primary → stationary-breathing): clean breathing frequency reference
- **ButtonPushing** (primary → interact-reach): reach; lean/exertion cue only
- **ChangeDirection** (primary → turn): in-place turn; yaw-rate/roll reference
- **Climbing** (primary → climb): wall climb cycle cadence
- **ClimbingDown** (primary → climb-down): descent cycle
- **ClimbingDownV2** (secondary → climb-down): alternate take
- **ClimbingDownWall** (secondary → climb-down): alternate take
- **ClimbingLadder** (primary → ladder): ladder cycle cadence
- **ClimbingToTop** (primary → ladder-detach): ladder top-out
- **ClimbingToTopV2** (secondary → ladder-detach): alternate take
- **ClimbingUpWall** (secondary → climb): alternate take
- **ClimbingV2** (secondary → climb): alternate take
- **ClimbingV3** (secondary → climb): alternate take
- **ClimbingV4** (secondary → climb): alternate take
- **ClimbingV5** (secondary → climb): alternate take
- **CrouchedToStanding** (primary → crouch-up): crouch→stand transition
- **CrouchedWalking** (primary → crouch-walk): crouch gait cadence + restricted bob
- **CrouchingIdle** (primary → crouch-idle): crouch posture breathing
- **FallOver** (secondary → stumble): exaggerated balance loss; decay shape only
- **Falling** (primary → fall): airborne posture (sway only, no gait)
- **FallingFlatImpact** (secondary → landing-hard): exaggerated full-body impact
- **FallingFromLosingBalance** (secondary → stumble): balance-loss onset
- **FallingToLanding** (primary → landing): landing compression + recovery duration
- **FreehangClimb** (secondary → ledge-climb): hanging traverse
- **GettingHit** (secondary → stumble): impact flinch impulse
- **HardLanding** (primary → landing-hard): deep landing reference
- **Idle** (primary → stationary-idle): standing idle; balance reference (head turns baked in)
- **Jogging** (primary → jog): gait cadence + bob source
- **Jump** (primary → jump): anticipation dip + launch
- **KneelingDown** (secondary → posture): kneel (no kneel state)
- **LeftShimmy** (primary → sidle): leftward shimmy
- **LookAround** (primary → stationary-look): head yaw/pitch while standing (look inertia)
- **LookOverShoulder** (primary → stationary-look): large head turn; turn-inertia reference
- **LookingThroughFilesLow** (primary → inspect-low): low inspection posture
- **Opening** (secondary → interact-operate): generic open
- **OpeningDoorInwards** (primary → interact-door): door opening
- **PickingUp** (primary → interact-pickup): bend/reach down
- **PullHeavyObject** (secondary → interact-pull): heavy pull exertion
- **PullHeavyObjectStart** (secondary → interact-pull): pull onset
- **PullHeavyObjectStop** (secondary → interact-pull): pull release
- **PullingLever** (primary → interact-operate): operate lever
- **PushStart** (secondary → interact-push): push onset
- **PushStop** (secondary → interact-push): push release
- **Pushing** (secondary → interact-push): sustained push
- **ReachingDown** (primary → inspect-lean): lean-down inspection
- **ReachingOut** (secondary → interact-reach): reach forward
- **RightShimmy** (primary → sidle): rightward shimmy
- **RopeClimb** (secondary → climb): rope cycle (no rope state)
- **Rummaging** (secondary → interact): two-handed search
- **Running** (primary → run): gait cadence + bob/exertion source
- **RunningToTurn** (primary → turn): running turn lean
- **RunningUpStairs** (secondary → stairs): step-up gait
- **SearchingFilesHigh** (primary → inspect-high): high reach inspection
- **SearchingPockets** (secondary → interact): brief fumble
- **SitToStand** (not-relevant → none): seated transition
- **SitToType** (not-relevant → none): seated typing
- **SittingIdle** (not-relevant → none): seated (no sit state)
- **SprintToWallClimb** (secondary → climb): sprint mantle onset
- **StandToSit** (not-relevant → none): seated transition
- **StandingToCrouched** (primary → crouch-down): stand→crouch transition duration/depth
- **StandingUp** (primary → crouch-up): alternate crouch→stand take
- **StandingUpV2** (secondary → crouch-up): alternate take
- **StartClimbingLadder** (primary → ladder-attach): ladder attach transient
- **StartWalking** (primary → walk-start): acceleration transient
- **StopWalking** (primary → walk-stop): deceleration/settle transient
- **TextingWhileStanding** (secondary → inspect-device): device-hold posture analogue (tablet)
- **ThrowObject** (secondary → interact-throw): no throw action in game
- **TypeToSit** (not-relevant → none): seated typing
- **Walking** (primary → walk): gait cadence + head/pelvis bob source
- **WalkingTurn180** (primary → turn): walking 180 turn
- **WalkingUpTheStairs** (secondary → stairs): step-up gait (no stair traversal state)
