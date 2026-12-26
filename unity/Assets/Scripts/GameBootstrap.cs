using UnityEngine;

/// <summary>
/// Starts the Safe Haven session, shows the disclaimer, and builds any missing
/// primitive objects or UI if the scene file did not wire them.
/// </summary>
public class GameBootstrap : MonoBehaviour
{
    public static GameBootstrap Instance { get; private set; }

    public bool started;
    public bool journalOpen;
    public bool techniquesOpen;
    public bool crisisOpen;

    GameUI ui;
    string talkPrompt = "";

    public bool BlocksMovement
    {
        get
        {
            return !started || journalOpen || techniquesOpen || crisisOpen ||
                   (DialogueManager.Instance != null && DialogueManager.Instance.IsActive);
        }
    }

    public bool BlocksLook
    {
        get { return BlocksMovement; }
    }

    void Awake()
    {
        Instance = this;
        EnsureManagers();
        EnsureWorld();
        ui = gameObject.GetComponent<GameUI>();
        if (ui == null)
        {
            ui = gameObject.AddComponent<GameUI>();
        }
    }

    void Start()
    {
        Cursor.lockState = CursorLockMode.None;
        Cursor.visible = true;
        if (ui != null)
        {
            ui.ShowDisclaimer();
        }
    }

    void Update()
    {
        if (!started)
        {
            return;
        }

        if (Input.GetKeyDown(KeyCode.Escape))
        {
            journalOpen = false;
            techniquesOpen = false;
            crisisOpen = false;
            if (DialogueManager.Instance != null && DialogueManager.Instance.IsActive)
            {
                DialogueManager.Instance.End();
            }

            RefreshCursor();
            if (ui != null)
            {
                ui.Refresh();
            }
        }

        if (Input.GetKeyDown(KeyCode.J) && DialogueManager.Instance != null && !DialogueManager.Instance.IsActive)
        {
            journalOpen = !journalOpen;
            techniquesOpen = false;
            crisisOpen = false;
            RefreshCursor();
            ui.Refresh();
        }

        if (Input.GetKeyDown(KeyCode.T) && DialogueManager.Instance != null && !DialogueManager.Instance.IsActive)
        {
            techniquesOpen = !techniquesOpen;
            journalOpen = false;
            crisisOpen = false;
            RefreshCursor();
            ui.Refresh();
        }

        if (Input.GetKeyDown(KeyCode.C))
        {
            crisisOpen = !crisisOpen;
            journalOpen = false;
            techniquesOpen = false;
            RefreshCursor();
            ui.Refresh();
        }
    }

    public void BeginGame(string name)
    {
        if (StatsManager.Instance != null)
        {
            StatsManager.Instance.StartNewGame(name);
        }

        started = true;
        journalOpen = false;
        techniquesOpen = false;
        crisisOpen = false;
        RefreshCursor();
        if (ui != null)
        {
            ui.Refresh();
        }
    }

    public void LoadGame()
    {
        if (SaveLoadManager.Instance == null)
        {
            return;
        }

        string result = SaveLoadManager.Instance.Load();
        started = true;
        if (StatsManager.Instance != null)
        {
            StatsManager.Instance.lastNotice = result;
        }

        RefreshCursor();
        if (ui != null)
        {
            ui.Refresh();
        }
    }

    public void SetTalkPrompt(string prompt)
    {
        if (talkPrompt == prompt)
        {
            return;
        }

        talkPrompt = prompt ?? "";
        if (ui != null)
        {
            ui.SetPrompt(talkPrompt);
        }
    }

    public void RefreshCursor()
    {
        bool uiOpen = BlocksMovement;
        Cursor.lockState = uiOpen ? CursorLockMode.None : CursorLockMode.Locked;
        Cursor.visible = uiOpen;
    }

    void EnsureManagers()
    {
        if (GetComponent<StatsManager>() == null)
        {
            gameObject.AddComponent<StatsManager>();
        }

        if (GetComponent<DialogueManager>() == null)
        {
            gameObject.AddComponent<DialogueManager>();
        }

        if (GetComponent<SaveLoadManager>() == null)
        {
            gameObject.AddComponent<SaveLoadManager>();
        }
    }

    void EnsureWorld()
    {
        if (GameObject.Find("Ground") == null)
        {
            GameObject ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Ground";
            ground.transform.localScale = new Vector3(3f, 1f, 3f);
            HopeforthUrpMaterials.Apply(ground.GetComponent<Renderer>());
        }

        PlayerController player = FindAnyObjectByType<PlayerController>();
        if (player == null)
        {
            GameObject body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "Player";
            body.tag = "Player";
            body.transform.position = new Vector3(0f, 1f, -3f);
            Collider capsuleCollider = body.GetComponent<Collider>();
            if (capsuleCollider != null)
            {
                Destroy(capsuleCollider);
            }

            CharacterController controller = body.AddComponent<CharacterController>();
            controller.height = 2f;
            controller.radius = 0.5f;
            controller.center = Vector3.zero;
            player = body.AddComponent<PlayerController>();
            HopeforthUrpMaterials.Apply(body.GetComponent<Renderer>());
        }

        NpcInteractable npc = FindAnyObjectByType<NpcInteractable>();
        if (npc == null)
        {
            GameObject alex = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            alex.name = "Alex";
            alex.transform.position = new Vector3(2.2f, 1f, 2.4f);
            npc = alex.AddComponent<NpcInteractable>();
            npc.characterId = "alex";
            npc.displayName = "Alex";
            HopeforthUrpMaterials.Apply(alex.GetComponent<Renderer>());
        }

        Camera camera = Camera.main;
        if (camera == null)
        {
            GameObject cameraObject = new GameObject("Main Camera");
            cameraObject.tag = "MainCamera";
            camera = cameraObject.AddComponent<Camera>();
            cameraObject.AddComponent<AudioListener>();
        }

        FollowCamera follow = camera.GetComponent<FollowCamera>();
        if (follow == null)
        {
            follow = camera.gameObject.AddComponent<FollowCamera>();
        }

        follow.target = player.transform;
        player.followCamera = follow;

        if (FindAnyObjectByType<Light>() == null)
        {
            GameObject lightObject = new GameObject("Directional Light");
            Light light = lightObject.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 3.14f;
            lightObject.transform.rotation = Quaternion.Euler(50f, -30f, 0f);
        }

        HopeforthUrpMaterials.ApplyToScene();
    }
}
