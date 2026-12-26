#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

/// <summary>
/// Optional rebuild helper. The committed SafeHaven scene already contains the
/// primitives. Use this menu if a later edit leaves the scene incomplete.
/// This script does not play the scene.
/// </summary>
public static class HopeforthSceneBuilder
{
    const string ScenePath = "Assets/Scenes/SafeHaven.unity";

    [MenuItem("Hopeforth/Rebuild Safe Haven Scene")]
    public static void Rebuild()
    {
        Scene scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

        Material lit = LoadLitMaterial();

        GameObject ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
        ground.name = "Ground";
        ground.transform.localScale = new Vector3(3f, 1f, 3f);
        ApplyLit(ground, lit);

        CreateBox("Wall North", new Vector3(0f, 1.5f, 15f), new Vector3(30f, 3f, 0.4f), lit);
        CreateBox("Wall South", new Vector3(0f, 1.5f, -15f), new Vector3(30f, 3f, 0.4f), lit);
        CreateBox("Wall East", new Vector3(15f, 1.5f, 0f), new Vector3(0.4f, 3f, 30f), lit);
        CreateBox("Wall West", new Vector3(-15f, 1.5f, 0f), new Vector3(0.4f, 3f, 30f), lit);
        CreateBox("Bench", new Vector3(2.2f, 0.3f, 1.4f), new Vector3(2.2f, 0.6f, 0.6f), lit);

        GameObject player = GameObject.CreatePrimitive(PrimitiveType.Capsule);
        player.name = "Player";
        player.tag = "Player";
        player.transform.position = new Vector3(0f, 1f, -3f);
        ApplyLit(player, lit);
        Object.DestroyImmediate(player.GetComponent<Collider>());
        CharacterController controller = player.AddComponent<CharacterController>();
        controller.height = 2f;
        controller.radius = 0.5f;
        PlayerController playerController = player.AddComponent<PlayerController>();

        GameObject alex = GameObject.CreatePrimitive(PrimitiveType.Capsule);
        alex.name = "Alex";
        alex.transform.position = new Vector3(2.2f, 1f, 2.4f);
        ApplyLit(alex, lit);
        NpcInteractable npc = alex.AddComponent<NpcInteractable>();
        npc.characterId = "alex";
        npc.displayName = "Alex";

        Light sun = Object.FindAnyObjectByType<Light>();
        if (sun != null)
        {
            sun.intensity = 3.14f;
        }

        Camera camera = Camera.main;
        FollowCamera follow = camera.gameObject.AddComponent<FollowCamera>();
        follow.target = player.transform;
        playerController.followCamera = follow;

        GameObject systems = new GameObject("GameSystems");
        systems.AddComponent<StatsManager>();
        systems.AddComponent<DialogueManager>();
        systems.AddComponent<SaveLoadManager>();
        systems.AddComponent<GameBootstrap>();
        systems.AddComponent<GameUI>();

        EditorSceneManager.SaveScene(scene, ScenePath);
        EditorBuildSettings.scenes = new[]
        {
            new EditorBuildSettingsScene(ScenePath, true)
        };
        Debug.Log("Hopeforth Safe Haven scene rebuilt. This menu does not enter Play Mode.");
    }

    static void CreateBox(string name, Vector3 position, Vector3 scale, Material lit)
    {
        GameObject box = GameObject.CreatePrimitive(PrimitiveType.Cube);
        box.name = name;
        box.transform.position = position;
        box.transform.localScale = scale;
        ApplyLit(box, lit);
    }

    static Material LoadLitMaterial()
    {
        Material lit = AssetDatabase.LoadAssetAtPath<Material>("Assets/Materials/SafeHavenLit.mat");
        if (lit != null)
        {
            return lit;
        }

        Shader shader = Shader.Find("Universal Render Pipeline/Lit");
        if (shader == null)
        {
            return null;
        }

        lit = new Material(shader);
        Color color = new Color(0.74f, 0.75f, 0.71f, 1f);
        lit.color = color;
        if (lit.HasProperty("_BaseColor"))
        {
            lit.SetColor("_BaseColor", color);
        }

        return lit;
    }

    static void ApplyLit(GameObject target, Material lit)
    {
        if (target == null || lit == null)
        {
            return;
        }

        Renderer renderer = target.GetComponent<Renderer>();
        if (renderer != null)
        {
            renderer.sharedMaterial = lit;
        }
    }
}
#endif
