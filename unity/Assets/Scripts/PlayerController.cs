using UnityEngine;

/// <summary>
/// Third-person capsule controller. WASD / arrows walk, mouse looks, E talks.
/// Movement pauses while dialogue or a menu is open.
/// </summary>
[RequireComponent(typeof(CharacterController))]
public class PlayerController : MonoBehaviour
{
    public float moveSpeed = 4.5f;
    public float turnSpeed = 10f;
    public float gravity = -18f;
    public FollowCamera followCamera;

    CharacterController controller;
    float verticalVelocity;
    NpcInteractable nearbyNpc;

    public bool MovementBlocked
    {
        get
        {
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.BlocksMovement)
            {
                return true;
            }

            return DialogueManager.Instance != null && DialogueManager.Instance.IsActive;
        }
    }

    void Awake()
    {
        controller = GetComponent<CharacterController>();
    }

    void Update()
    {
        if (controller == null)
        {
            return;
        }

        if (!controller.isGrounded)
        {
            verticalVelocity += gravity * Time.deltaTime;
        }
        else if (verticalVelocity < 0f)
        {
            verticalVelocity = -1f;
        }

        Vector3 move = Vector3.zero;
        if (!MovementBlocked)
        {
            float horizontal = Input.GetAxisRaw("Horizontal");
            float vertical = Input.GetAxisRaw("Vertical");
            Vector3 input = new Vector3(horizontal, 0f, vertical);
            if (input.sqrMagnitude > 1f)
            {
                input.Normalize();
            }

            float yaw = followCamera != null ? followCamera.Yaw : transform.eulerAngles.y;
            Vector3 direction = Quaternion.Euler(0f, yaw, 0f) * input;
            if (direction.sqrMagnitude > 0.01f)
            {
                Quaternion target = Quaternion.LookRotation(direction, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, target, turnSpeed * Time.deltaTime);
                move = direction * moveSpeed;
            }

            if (Input.GetKeyDown(KeyCode.E) && nearbyNpc != null)
            {
                nearbyNpc.Talk();
            }
        }

        move.y = verticalVelocity;
        controller.Move(move * Time.deltaTime);
        FindNearbyNpc();
    }

    public void Teleport(Vector3 position, float yaw)
    {
        if (controller != null)
        {
            controller.enabled = false;
        }

        transform.position = position;
        transform.rotation = Quaternion.Euler(0f, yaw, 0f);
        if (controller != null)
        {
            controller.enabled = true;
        }
    }

    void FindNearbyNpc()
    {
        nearbyNpc = null;
        NpcInteractable[] npcs = FindObjectsOfType<NpcInteractable>();
        float best = 2.4f;
        for (int i = 0; i < npcs.Length; i++)
        {
            float distance = Vector3.Distance(transform.position, npcs[i].transform.position);
            if (distance < best)
            {
                best = distance;
                nearbyNpc = npcs[i];
            }
        }

        if (GameBootstrap.Instance != null)
        {
            GameBootstrap.Instance.SetTalkPrompt(nearbyNpc != null && !MovementBlocked
                ? "Press E to talk with " + nearbyNpc.displayName
                : "");
        }
    }
}
