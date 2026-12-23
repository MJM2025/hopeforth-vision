using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Branching dialogue with conditions and effects, loaded through JsonUtility.
/// </summary>
public class DialogueManager : MonoBehaviour
{
    public static DialogueManager Instance { get; private set; }

    [Serializable]
    public class EffectEntry
    {
        public string key;
        public int intValue;
        public string stringValue;
        public bool isString;
    }

    [Serializable]
    public class ChoiceData
    {
        public string text;
        public string next;
        public string condition;
        public EffectEntry[] effects;
    }

    [Serializable]
    public class NodeData
    {
        public string id;
        public string speaker;
        public string text;
        public bool isEnd;
        public EffectEntry[] effects;
        public ChoiceData[] choices;
    }

    [Serializable]
    public class TreeData
    {
        public string id;
        public NodeData[] nodes;
    }

    [Serializable]
    public class DialogueLibrary
    {
        public TreeData[] dialogues;
    }

    [Serializable]
    public class CharacterEntry
    {
        public string id;
        public string name;
        public string dialogue;
        public string laterDialogue;
        public int laterRelationship;
        public string laterFlag;
    }

    [Serializable]
    public class CharacterLibrary
    {
        public CharacterEntry[] characters;
    }

    DialogueLibrary library;
    CharacterLibrary characters;
    string currentDialogue;
    string currentNode;
    readonly List<string> notices = new List<string>();
    bool nodeEffectsApplied;

    public event Action Changed;

    public bool IsActive
    {
        get { return !string.IsNullOrEmpty(currentDialogue) && !string.IsNullOrEmpty(currentNode); }
    }

    void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }

        Instance = this;
        LoadContent();
    }

    public string DialogueIdFor(string characterId)
    {
        CharacterEntry character = FindCharacter(characterId);
        if (character == null)
        {
            return characterId == "alex" ? "alex_first_meeting" : "";
        }

        StatsManager stats = StatsManager.Instance;
        int relationship = stats != null ? stats.GetRelationship(characterId) : 0;
        bool later = !string.IsNullOrEmpty(character.laterDialogue) &&
                     (relationship >= character.laterRelationship ||
                      (!string.IsNullOrEmpty(character.laterFlag) && stats != null && stats.HasFlag(character.laterFlag)));
        return later ? character.laterDialogue : character.dialogue;
    }

    public bool StartForCharacter(string characterId)
    {
        string dialogueId = DialogueIdFor(characterId);
        if (StatsManager.Instance != null)
        {
            StatsManager.Instance.NoteTalk(characterId);
        }

        return StartDialogue(dialogueId);
    }

    public bool StartDialogue(string dialogueId)
    {
        TreeData tree = FindTree(dialogueId);
        if (tree == null)
        {
            return false;
        }

        currentDialogue = dialogueId;
        currentNode = "start";
        nodeEffectsApplied = false;
        notices.Clear();
        Notify();
        return true;
    }

    public NodeData CurrentNode()
    {
        TreeData tree = FindTree(currentDialogue);
        if (tree == null || tree.nodes == null)
        {
            return null;
        }

        for (int i = 0; i < tree.nodes.Length; i++)
        {
            if (tree.nodes[i].id == currentNode)
            {
                ApplyNodeEffectsOnce(tree.nodes[i]);
                return tree.nodes[i];
            }
        }

        return null;
    }

    public List<ChoiceData> AvailableChoices()
    {
        var result = new List<ChoiceData>();
        NodeData node = PeekNode();
        if (node == null || node.choices == null)
        {
            return result;
        }

        for (int i = 0; i < node.choices.Length; i++)
        {
            if (Evaluate(node.choices[i].condition))
            {
                result.Add(node.choices[i]);
            }
        }

        return result;
    }

    public void Choose(int index)
    {
        List<ChoiceData> choices = AvailableChoices();
        if (index < 0 || index >= choices.Count)
        {
            return;
        }

        ApplyEffects(choices[index].effects);
        currentNode = choices[index].next;
        nodeEffectsApplied = false;
        NodeData node = PeekNode();
        if (node == null)
        {
            End();
            return;
        }

        Notify();
    }

    public void ContinueOrEnd()
    {
        NodeData node = CurrentNode();
        if (node == null)
        {
            End();
            return;
        }

        if (AvailableChoices().Count == 0)
        {
            End();
        }
    }

    public void End()
    {
        currentDialogue = null;
        currentNode = null;
        nodeEffectsApplied = false;
        Notify();
    }

    public string DrainNotices()
    {
        if (notices.Count == 0)
        {
            return "";
        }

        string text = string.Join("\n", notices.ToArray());
        notices.Clear();
        return text;
    }

    NodeData PeekNode()
    {
        TreeData tree = FindTree(currentDialogue);
        if (tree == null || tree.nodes == null)
        {
            return null;
        }

        for (int i = 0; i < tree.nodes.Length; i++)
        {
            if (tree.nodes[i].id == currentNode)
            {
                return tree.nodes[i];
            }
        }

        return null;
    }

    void ApplyNodeEffectsOnce(NodeData node)
    {
        if (nodeEffectsApplied || node == null)
        {
            return;
        }

        ApplyEffects(node.effects);
        nodeEffectsApplied = true;
    }

    void ApplyEffects(EffectEntry[] effects)
    {
        if (effects == null || StatsManager.Instance == null)
        {
            return;
        }

        StatsManager stats = StatsManager.Instance;
        for (int i = 0; i < effects.Length; i++)
        {
            EffectEntry effect = effects[i];
            if (effect == null || string.IsNullOrEmpty(effect.key))
            {
                continue;
            }

            if (effect.key == "mood")
            {
                stats.AdjustMood(effect.intValue, "Dialogue effect");
            }
            else if (effect.key == "energy")
            {
                stats.AdjustEnergy(effect.intValue);
            }
            else if (effect.key == "resilience")
            {
                stats.AdjustResilience(effect.intValue);
            }
            else if (effect.key == "awareness")
            {
                stats.AdjustAwareness(effect.intValue);
            }
            else if (effect.key.StartsWith("relationship."))
            {
                stats.AdjustRelationship(effect.key.Substring("relationship.".Length), effect.intValue);
            }
            else if (effect.key == "add_technique")
            {
                stats.AddTechnique(effect.stringValue);
            }
            else if (effect.key == "journal")
            {
                stats.AddJournal(effect.stringValue);
            }
            else if (effect.key == "set_flag")
            {
                stats.SetFlag(effect.stringValue);
            }
            else if (effect.key == "start_quest" || effect.key == "advance_quest" || effect.key == "complete_quest")
            {
                notices.Add("Quest note: " + effect.stringValue);
            }
        }
    }

    bool Evaluate(string condition)
    {
        if (string.IsNullOrEmpty(condition) || StatsManager.Instance == null)
        {
            return string.IsNullOrEmpty(condition);
        }

        StatsManager stats = StatsManager.Instance;
        try
        {
            if (condition.StartsWith("mood"))
            {
                return CompareStat(stats.mood, condition.Substring(4).Trim());
            }

            if (condition.StartsWith("energy"))
            {
                return CompareStat(stats.energy, condition.Substring(6).Trim());
            }

            if (condition.StartsWith("resilience"))
            {
                return CompareStat(stats.resilience, condition.Substring(10).Trim());
            }

            if (condition.StartsWith("awareness"))
            {
                return CompareStat(stats.awareness, condition.Substring(9).Trim());
            }

            if (condition.StartsWith("relationship."))
            {
                string[] parts = condition.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
                string npc = parts[0].Substring("relationship.".Length);
                return Compare(stats.GetRelationship(npc), parts[1], int.Parse(parts[2]));
            }

            if (condition.StartsWith("has_technique "))
            {
                return stats.HasTechnique(condition.Substring(14).Trim());
            }

            if (condition.StartsWith("completed_quest "))
            {
                return stats.completedQuests.Contains(condition.Substring(16).Trim());
            }

            if (condition.StartsWith("has_flag "))
            {
                return stats.HasFlag(condition.Substring(9).Trim());
            }

            if (condition.StartsWith("location "))
            {
                return stats.currentLocation == condition.Substring(9).Trim();
            }
        }
        catch (Exception)
        {
            return false;
        }

        return false;
    }

    static bool CompareStat(int value, string expression)
    {
        string[] parts = expression.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
        return Compare(value, parts[0], int.Parse(parts[1]));
    }

    static bool Compare(int a, string op, int b)
    {
        if (op == ">=") return a >= b;
        if (op == "<=") return a <= b;
        if (op == ">") return a > b;
        if (op == "<") return a < b;
        if (op == "==") return a == b;
        return false;
    }

    TreeData FindTree(string id)
    {
        if (library == null || library.dialogues == null || string.IsNullOrEmpty(id))
        {
            return null;
        }

        for (int i = 0; i < library.dialogues.Length; i++)
        {
            if (library.dialogues[i].id == id)
            {
                return library.dialogues[i];
            }
        }

        return null;
    }

    CharacterEntry FindCharacter(string id)
    {
        if (characters == null || characters.characters == null)
        {
            return null;
        }

        for (int i = 0; i < characters.characters.Length; i++)
        {
            if (characters.characters[i].id == id)
            {
                return characters.characters[i];
            }
        }

        return null;
    }

    void LoadContent()
    {
        TextAsset dialogueAsset = Resources.Load<TextAsset>("dialogues_unity");
        if (dialogueAsset != null)
        {
            library = JsonUtility.FromJson<DialogueLibrary>(dialogueAsset.text);
        }

        TextAsset characterAsset = Resources.Load<TextAsset>("characters_unity");
        if (characterAsset != null)
        {
            characters = JsonUtility.FromJson<CharacterLibrary>(characterAsset.text);
        }
    }

    void Notify()
    {
        if (Changed != null)
        {
            Changed();
        }
    }
}
