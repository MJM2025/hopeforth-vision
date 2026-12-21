using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Player stats, journal, techniques, flags, and relationships.
/// Mood, energy, resilience, and awareness stay in the 0-100 range.
/// </summary>
public class StatsManager : MonoBehaviour
{
    public static StatsManager Instance { get; private set; }

    public const string Disclaimer =
        "This is not therapy, diagnosis, or a substitute for professional mental health care. " +
        "If you are in crisis, contact local emergency services or a crisis line (for example 988 in the United States).";

    [Serializable]
    public class RelationshipEntry
    {
        public string id;
        public int value;
    }

    [Serializable]
    public class TechniqueEntry
    {
        public string id;
        public string name;
        public string description;
        public int moodBoost;
        public int energyCost;
        public string prompt;
        public string note;
    }

    [Serializable]
    public class TechniqueLibrary
    {
        public TechniqueEntry[] techniques;
    }

    public string playerName = "Traveler";
    public int mood = 50;
    public int energy = 70;
    public int resilience = 40;
    public int awareness = 30;

    public readonly List<RelationshipEntry> relationships = new List<RelationshipEntry>();
    public readonly List<string> journal = new List<string>();
    public readonly List<string> completedQuests = new List<string>();
    public readonly List<string> activeTechniques = new List<string>();
    public readonly List<string> flags = new List<string>();
    public readonly List<string> visited = new List<string>();

    public string currentLocation = "safe_haven";
    public bool questActive;
    public int questStep;
    public string lastNotice = "";

    TechniqueLibrary techniqueLibrary;

    public event Action Changed;

    void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }

        Instance = this;
        LoadTechniques();
    }

    public void StartNewGame(string name)
    {
        playerName = string.IsNullOrWhiteSpace(name) ? "Traveler" : name.Trim();
        mood = 50;
        energy = 70;
        resilience = 40;
        awareness = 30;
        relationships.Clear();
        journal.Clear();
        completedQuests.Clear();
        activeTechniques.Clear();
        flags.Clear();
        visited.Clear();
        currentLocation = "safe_haven";
        questActive = true;
        questStep = 0;
        lastNotice = "";
        MarkVisited("safe_haven");
        AddJournal("Arrived at Safe Haven.");
        AdvanceQuestIf("visit", "safe_haven");
        Notify();
    }

    public void ApplySave(SaveLoadManager.SaveData data)
    {
        if (data == null)
        {
            return;
        }

        playerName = string.IsNullOrWhiteSpace(data.name) ? "Traveler" : data.name;
        mood = Clamp(data.mood);
        energy = Clamp(data.energy);
        resilience = Clamp(data.resilience);
        awareness = Clamp(data.awareness);
        currentLocation = string.IsNullOrEmpty(data.currentLocation) ? "safe_haven" : data.currentLocation;
        questActive = data.questActive;
        questStep = data.questStep;
        Replace(relationships, data.relationships);
        Replace(journal, data.journal);
        Replace(completedQuests, data.completedQuests);
        Replace(activeTechniques, data.activeTechniques);
        Replace(flags, data.flags);
        Replace(visited, data.visited);
        lastNotice = "Loaded save.";
        Notify();
    }

    public int GetRelationship(string id)
    {
        for (int i = 0; i < relationships.Count; i++)
        {
            if (relationships[i].id == id)
            {
                return relationships[i].value;
            }
        }

        return 0;
    }

    public void AdjustRelationship(string id, int amount)
    {
        if (string.IsNullOrEmpty(id))
        {
            return;
        }

        for (int i = 0; i < relationships.Count; i++)
        {
            if (relationships[i].id == id)
            {
                relationships[i].value = Mathf.Clamp(relationships[i].value + amount, -100, 100);
                Notify();
                return;
            }
        }

        relationships.Add(new RelationshipEntry { id = id, value = Mathf.Clamp(amount, -100, 100) });
        Notify();
    }

    public void AdjustMood(int amount, string reason = "")
    {
        int old = mood;
        mood = Clamp(mood + amount);
        if (!string.IsNullOrEmpty(reason) && old != mood)
        {
            journal.Add("Mood " + old + " → " + mood + ": " + reason);
        }

        Notify();
    }

    public void AdjustEnergy(int amount)
    {
        energy = Clamp(energy + amount);
        Notify();
    }

    public void AdjustResilience(int amount)
    {
        resilience = Clamp(resilience + amount);
        Notify();
    }

    public void AdjustAwareness(int amount)
    {
        awareness = Clamp(awareness + amount);
        Notify();
    }

    public void SetFlag(string flag)
    {
        if (!string.IsNullOrEmpty(flag) && !flags.Contains(flag))
        {
            flags.Add(flag);
            Notify();
        }
    }

    public bool HasFlag(string flag)
    {
        return flags.Contains(flag);
    }

    public bool HasTechnique(string id)
    {
        return activeTechniques.Contains(id);
    }

    public void AddTechnique(string id)
    {
        if (!string.IsNullOrEmpty(id) && !activeTechniques.Contains(id))
        {
            activeTechniques.Add(id);
            Notify();
        }
    }

    public void AddJournal(string line)
    {
        if (string.IsNullOrWhiteSpace(line))
        {
            return;
        }

        journal.Add(line.Trim());
        AdvanceQuestIf("journal", "");
        Notify();
    }

    public void MarkVisited(string locationId)
    {
        if (!string.IsNullOrEmpty(locationId) && !visited.Contains(locationId))
        {
            visited.Add(locationId);
        }
    }

    public TechniqueEntry[] GetTechniques()
    {
        return techniqueLibrary != null && techniqueLibrary.techniques != null
            ? techniqueLibrary.techniques
            : Array.Empty<TechniqueEntry>();
    }

    public string UseTechnique(string id)
    {
        TechniqueEntry tech = FindTechnique(id);
        if (tech == null)
        {
            return "Technique not found.";
        }

        if (energy < tech.energyCost)
        {
            return "You're too tired right now. Rest first.";
        }

        AdjustEnergy(-tech.energyCost);
        AddTechnique(id);
        AdjustMood(tech.moodBoost, "Used " + tech.name);
        AdvanceQuestIf("technique", id);
        string note = string.IsNullOrEmpty(tech.note)
            ? "This is an optional practice, not a treatment."
            : tech.note;
        lastNotice = "You practiced " + tech.name + ".";
        Notify();
        return tech.name + "\n" + tech.prompt + "\n(" + note + ")";
    }

    public string Rest()
    {
        AdjustEnergy(18);
        AdjustMood(3, "Rest");
        lastNotice = "You rest for a while. Energy returns a little.";
        Notify();
        return lastNotice;
    }

    public string StatusLine()
    {
        string rel = relationships.Count == 0 ? "none" : "";
        for (int i = 0; i < relationships.Count; i++)
        {
            if (i > 0)
            {
                rel += ", ";
            }

            rel += relationships[i].id + ":" + relationships[i].value;
        }

        return playerName + "  |  Mood " + mood + "  Energy " + energy +
               "  Resilience " + resilience + "  Awareness " + awareness +
               "\nRelationships: " + rel;
    }

    public string QuestLine()
    {
        if (completedQuests.Contains("first_steps"))
        {
            return "Quest: Finding Solid Ground — complete.";
        }

        if (!questActive)
        {
            return "Quest: none";
        }

        string[] steps =
        {
            "Arrive at Safe Haven and notice how your body feels.",
            "Practice the 5-4-3-2-1 grounding technique.",
            "Write one honest sentence in your journal."
        };
        int index = Mathf.Clamp(questStep, 0, steps.Length - 1);
        return "Quest: Finding Solid Ground — " + steps[index];
    }

    public void NoteTalk(string characterId)
    {
        AdvanceQuestIf("talk", characterId);
    }

    void AdvanceQuestIf(string action, string target)
    {
        if (!questActive || completedQuests.Contains("first_steps"))
        {
            return;
        }

        bool match = false;
        if (questStep == 0 && action == "visit" && target == "safe_haven")
        {
            match = true;
        }
        else if (questStep == 1 && action == "technique" && target == "grounding_5_4_3_2_1")
        {
            match = true;
        }
        else if (questStep == 2 && action == "journal")
        {
            match = true;
        }

        if (!match)
        {
            return;
        }

        questStep += 1;
        if (questStep >= 3)
        {
            questActive = false;
            if (!completedQuests.Contains("first_steps"))
            {
                completedQuests.Add("first_steps");
            }

            AdjustMood(10, "Quest complete: Finding Solid Ground");
            AdjustResilience(5);
            AdjustAwareness(10);
            lastNotice = "Quest complete: Finding Solid Ground.";
        }

        Notify();
    }

    TechniqueEntry FindTechnique(string id)
    {
        TechniqueEntry[] list = GetTechniques();
        for (int i = 0; i < list.Length; i++)
        {
            if (list[i].id == id)
            {
                return list[i];
            }
        }

        return null;
    }

    void LoadTechniques()
    {
        TextAsset asset = Resources.Load<TextAsset>("techniques_unity");
        if (asset != null)
        {
            techniqueLibrary = JsonUtility.FromJson<TechniqueLibrary>(asset.text);
        }

        if (techniqueLibrary == null)
        {
            techniqueLibrary = new TechniqueLibrary { techniques = Array.Empty<TechniqueEntry>() };
        }
    }

    static int Clamp(int value)
    {
        return Mathf.Clamp(value, 0, 100);
    }

    static void Replace(List<RelationshipEntry> target, RelationshipEntry[] source)
    {
        target.Clear();
        if (source == null)
        {
            return;
        }

        target.AddRange(source);
    }

    static void Replace(List<string> target, string[] source)
    {
        target.Clear();
        if (source == null)
        {
            return;
        }

        target.AddRange(source);
    }

    void Notify()
    {
        if (Changed != null)
        {
            Changed();
        }
    }
}
