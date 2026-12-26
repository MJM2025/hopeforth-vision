using UnityEngine;

/// <summary>
/// Built-in third-person orbit camera used because Cinemachine cannot be imported
/// without the Unity Editor. See unity/CINEMACHINE.md for the later swap.
/// </summary>
public class FollowCamera : MonoBehaviour
{
    public Transform target;
    public float distance = 5.2f;
    public float height = 1.45f;
    public float mouseSensitivity = 2.4f;
    public float minPitch = -8f;
    public float maxPitch = 55f;
    public float followLerp = 12f;

    public float Yaw { get; private set; }
    public float Pitch { get; private set; } = 18f;

    void Start()
    {
        if (target != null)
        {
            Yaw = target.eulerAngles.y;
        }
    }

    void LateUpdate()
    {
        if (target == null)
        {
            return;
        }

        bool blocked = GameBootstrap.Instance != null && GameBootstrap.Instance.BlocksLook;
        if (!blocked && Cursor.lockState == CursorLockMode.Locked)
        {
            Yaw += Input.GetAxis("Mouse X") * mouseSensitivity;
            Pitch -= Input.GetAxis("Mouse Y") * mouseSensitivity;
            Pitch = Mathf.Clamp(Pitch, minPitch, maxPitch);
        }

        Quaternion orbit = Quaternion.Euler(Pitch, Yaw, 0f);
        Vector3 focus = target.position + Vector3.up * height;
        Vector3 desired = focus - orbit * Vector3.forward * distance;
        transform.position = Vector3.Lerp(transform.position, desired, 1f - Mathf.Exp(-followLerp * Time.deltaTime));
        transform.rotation = Quaternion.LookRotation(focus - transform.position, Vector3.up);
    }
}
