using System;
using System.IO;
using UnityEngine;

/// <summary>
/// Save and load Hopeforth state with JsonUtility.
/// Files live in Application.persistentDataPath.
/// </summary>
public class SaveLoadManager : MonoBehaviour
{
    public static SaveLoadManager Instance { get; private set; }

    public const string DefaultSlot = "autosave";

    [Serializable]
    public class SaveData
    {
        public string name;
        public int mood;
        public int energy;
        public int resilience;
        public int awareness;
        public StatsManager.RelationshipEntry[] relationships;
        public string[] journal;
        public string[] completedQuests;
        public string[] activeTechniques;
        public string[] flags;
        public string[] visited;
        public string currentLocation;
        public bool questActive;
        public int questStep;
        public float playerX;
        public float playerY;
        public float playerZ;
        public float playerYaw;
    }

    void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }

        Instance = this;
    }

    public string SavePath(string slot = DefaultSlot)
    {
        string safe = string.IsNullOrWhiteSpace(slot) ? DefaultSlot : slot.Trim();
        foreach (char c in Path.GetInvalidFileNameChars())
        {
            safe = safe.Replace(c, '_');
        }

        return Path.Combine(Application.persistentDataPath, "hopeforth-" + safe + ".json");
    }

    public bool HasSave(string slot = DefaultSlot)
    {
        return File.Exists(SavePath(slot));
    }

    public string Save(string slot = DefaultSlot)
    {
        StatsManager stats = StatsManager.Instance;
        if (stats == null)
        {
            return "Nothing to save yet.";
        }

        var data = new SaveData
        {
            name = stats.playerName,
            mood = stats.mood,
            energy = stats.energy,
            resilience = stats.resilience,
            awareness = stats.awareness,
            relationships = stats.relationships.ToArray(),
            journal = stats.journal.ToArray(),
            completedQuests = stats.completedQuests.ToArray(),
            activeTechniques = stats.activeTechniques.ToArray(),
            flags = stats.flags.ToArray(),
            visited = stats.visited.ToArray(),
            currentLocation = stats.currentLocation,
            questActive = stats.questActive,
            questStep = stats.questStep
        };

        PlayerController player = FindAnyObjectByType<PlayerController>();
        if (player != null)
        {
            Vector3 position = player.transform.position;
            data.playerX = position.x;
            data.playerY = position.y;
            data.playerZ = position.z;
            data.playerYaw = player.transform.eulerAngles.y;
        }

        string json = JsonUtility.ToJson(data, true);
        File.WriteAllText(SavePath(slot), json);
        stats.lastNotice = "Saved to " + Path.GetFileName(SavePath(slot)) + ".";
        return stats.lastNotice;
    }

    public string Load(string slot = DefaultSlot)
    {
        string path = SavePath(slot);
        if (!File.Exists(path))
        {
            return "No save found.";
        }

        try
        {
            string json = File.ReadAllText(path);
            SaveData data = JsonUtility.FromJson<SaveData>(json);
            if (data == null)
            {
                return "Save file could not be read.";
            }

            if (StatsManager.Instance != null)
            {
                StatsManager.Instance.ApplySave(data);
            }

            PlayerController player = FindAnyObjectByType<PlayerController>();
            if (player != null)
            {
                player.Teleport(new Vector3(data.playerX, data.playerY, data.playerZ), data.playerYaw);
            }

            return "Loaded save.";
        }
        catch (Exception)
        {
            return "Save file could not be read.";
        }
    }
}
