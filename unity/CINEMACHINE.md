# Cinemachine-style camera notes

Cinemachine cannot be imported in the environment that prepared this project, because the Unity Editor cannot be licensed there. The Safe Haven scene therefore uses `FollowCamera`, a built-in third-person orbit camera.

Current setup:

- Target: Player capsule
- Follow point: player position + 1.45 m up
- Distance: 5.2 m
- Mouse orbit after Play begins
- Pitch clamp: -8° to 55°

## Optional Cinemachine swap on your computer

Do this only after the project opens in Unity on your machine.

1. Open **Window → Package Manager**.
2. Install **Cinemachine** 2.x for Unity 2022.3 (for example 2.9.7 or the 2.10 release Package Manager offers).
3. Keep the existing Main Camera. Add a **Cinemachine Brain** to it.
4. Create **Cinemachine → Virtual Camera**.
5. Set Follow and Look At to the Player.
6. Set Body to **3rd Person Follow** or **Transposer**, and Aim to **Composer**.
7. Disable or remove `FollowCamera` so two camera drivers do not fight.

Until you do that, leave `FollowCamera` in place. The project does not require Cinemachine to open.
