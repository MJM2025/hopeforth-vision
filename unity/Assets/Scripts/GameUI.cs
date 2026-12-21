using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

/// <summary>
/// Runtime uGUI: disclaimer, HUD, branching dialogue, journal, techniques, save/load.
/// Built-in UI only. No custom shaders.
/// </summary>
public class GameUI : MonoBehaviour
{
    Font font;
    Canvas canvas;
    Text hudText;
    Text promptText;
    Text noticeText;
    GameObject disclaimerPanel;
    GameObject dialoguePanel;
    Text speakerText;
    Text dialogueText;
    Transform choiceRoot;
    GameObject journalPanel;
    Text journalText;
    InputField journalInput;
    GameObject techniquesPanel;
    Transform techniqueRoot;
    Text techniqueResult;
    GameObject crisisPanel;
    InputField nameInput;
    string prompt = "";

    void Awake()
    {
        font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        if (font == null)
        {
            font = Resources.GetBuiltinResource<Font>("Arial.ttf");
        }

        EnsureEventSystem();
        BuildCanvas();
    }

    void Start()
    {
        if (StatsManager.Instance != null)
        {
            StatsManager.Instance.Changed += Refresh;
        }

        if (DialogueManager.Instance != null)
        {
            DialogueManager.Instance.Changed += Refresh;
        }

        Refresh();
    }

    void OnDestroy()
    {
        if (StatsManager.Instance != null)
        {
            StatsManager.Instance.Changed -= Refresh;
        }

        if (DialogueManager.Instance != null)
        {
            DialogueManager.Instance.Changed -= Refresh;
        }
    }

    public void ShowDisclaimer()
    {
        disclaimerPanel.SetActive(true);
        dialoguePanel.SetActive(false);
        journalPanel.SetActive(false);
        techniquesPanel.SetActive(false);
        crisisPanel.SetActive(false);
        Refresh();
    }

    public void SetPrompt(string text)
    {
        prompt = text ?? "";
        if (promptText != null)
        {
            promptText.text = prompt;
        }
    }

    public void Refresh()
    {
        if (hudText == null || StatsManager.Instance == null)
        {
            return;
        }

        StatsManager stats = StatsManager.Instance;
        hudText.text = stats.StatusLine() + "\n" + stats.QuestLine() +
                       "\nJ journal   T techniques   C crisis   Esc close";
        noticeText.text = stats.lastNotice ?? "";
        promptText.text = prompt;

        bool started = GameBootstrap.Instance != null && GameBootstrap.Instance.started;
        disclaimerPanel.SetActive(!started);
        bool talking = DialogueManager.Instance != null && DialogueManager.Instance.IsActive;
        dialoguePanel.SetActive(started && talking);
        journalPanel.SetActive(started && GameBootstrap.Instance.journalOpen);
        techniquesPanel.SetActive(started && GameBootstrap.Instance.techniquesOpen);
        crisisPanel.SetActive(GameBootstrap.Instance != null && GameBootstrap.Instance.crisisOpen);

        if (talking)
        {
            DrawDialogue();
        }

        if (started && GameBootstrap.Instance.journalOpen)
        {
            DrawJournal();
        }

        if (started && GameBootstrap.Instance.techniquesOpen)
        {
            DrawTechniques();
        }
    }

    void DrawDialogue()
    {
        DialogueManager.NodeData node = DialogueManager.Instance.CurrentNode();
        if (node == null)
        {
            return;
        }

        speakerText.text = node.speaker;
        dialogueText.text = node.text;
        string notices = DialogueManager.Instance.DrainNotices();
        if (!string.IsNullOrEmpty(notices))
        {
            dialogueText.text += "\n\n" + notices;
        }

        ClearChildren(choiceRoot);
        List<DialogueManager.ChoiceData> choices = DialogueManager.Instance.AvailableChoices();
        if (choices.Count == 0)
        {
            CreateButton(choiceRoot, node.isEnd ? "End conversation" : "Continue", () =>
            {
                DialogueManager.Instance.ContinueOrEnd();
                if (GameBootstrap.Instance != null)
                {
                    GameBootstrap.Instance.RefreshCursor();
                }
            });
            return;
        }

        for (int i = 0; i < choices.Count; i++)
        {
            int index = i;
            CreateButton(choiceRoot, (i + 1) + ". " + choices[i].text, () =>
            {
                DialogueManager.Instance.Choose(index);
                if (GameBootstrap.Instance != null)
                {
                    GameBootstrap.Instance.RefreshCursor();
                }
            });
        }
    }

    void DrawJournal()
    {
        StatsManager stats = StatsManager.Instance;
        if (stats.journal.Count == 0)
        {
            journalText.text = "The journal is empty. One honest sentence is enough.";
            return;
        }

        int start = Mathf.Max(0, stats.journal.Count - 8);
        var lines = new List<string>();
        for (int i = start; i < stats.journal.Count; i++)
        {
            lines.Add("• " + stats.journal[i]);
        }

        journalText.text = string.Join("\n", lines.ToArray());
    }

    void DrawTechniques()
    {
        ClearChildren(techniqueRoot);
        StatsManager.TechniqueEntry[] techniques = StatsManager.Instance.GetTechniques();
        for (int i = 0; i < techniques.Length; i++)
        {
            StatsManager.TechniqueEntry tech = techniques[i];
            CreateButton(techniqueRoot, tech.name + "  (−" + tech.energyCost + " energy)", () =>
            {
                techniqueResult.text = StatsManager.Instance.UseTechnique(tech.id);
                Refresh();
            });
        }
    }

    void BuildCanvas()
    {
        GameObject canvasObject = new GameObject("Hopeforth UI");
        canvas = canvasObject.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvasObject.AddComponent<CanvasScaler>().uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        canvasObject.GetComponent<CanvasScaler>().referenceResolution = new Vector2(1280, 720);
        canvasObject.AddComponent<GraphicRaycaster>();

        hudText = CreateText(canvasObject.transform, "HUD", new Vector2(16, -16), new Vector2(620, 90), 16, TextAnchor.UpperLeft);
        promptText = CreateText(canvasObject.transform, "Prompt", new Vector2(0, 28), new Vector2(700, 32), 18, TextAnchor.LowerCenter);
        RectTransform promptRect = promptText.rectTransform;
        promptRect.anchorMin = new Vector2(0.5f, 0f);
        promptRect.anchorMax = new Vector2(0.5f, 0f);
        promptRect.pivot = new Vector2(0.5f, 0f);
        noticeText = CreateText(canvasObject.transform, "Notice", new Vector2(16, 16), new Vector2(620, 28), 16, TextAnchor.LowerLeft);
        RectTransform noticeRect = noticeText.rectTransform;
        noticeRect.anchorMin = Vector2.zero;
        noticeRect.anchorMax = Vector2.zero;
        noticeRect.pivot = Vector2.zero;

        disclaimerPanel = CreatePanel(canvasObject.transform, "Disclaimer", new Vector2(640, 420));
        CreateText(disclaimerPanel.transform, "Title", new Vector2(0, 160), new Vector2(580, 40), 26, TextAnchor.MiddleCenter).text = "Hopeforth Vision";
        Text disclaimer = CreateText(disclaimerPanel.transform, "Body", new Vector2(0, 70), new Vector2(580, 120), 16, TextAnchor.UpperCenter);
        disclaimer.text = StatsManager.Disclaimer + "\n\nA fictional visit to Safe Haven. You can stop whenever you want.";
        nameInput = CreateInput(disclaimerPanel.transform, "Name", new Vector2(0, -20), "Traveler");
        CreateButton(disclaimerPanel.transform, "Begin", new Vector2(-110, -90), () =>
        {
            GameBootstrap.Instance.BeginGame(nameInput.text);
        });
        CreateButton(disclaimerPanel.transform, "Load save", new Vector2(110, -90), () =>
        {
            GameBootstrap.Instance.LoadGame();
        });
        CreateButton(disclaimerPanel.transform, "Crisis resources", new Vector2(0, -150), () =>
        {
            GameBootstrap.Instance.crisisOpen = true;
            Refresh();
        });

        dialoguePanel = CreatePanel(canvasObject.transform, "Dialogue", new Vector2(720, 360));
        speakerText = CreateText(dialoguePanel.transform, "Speaker", new Vector2(0, 140), new Vector2(660, 32), 20, TextAnchor.MiddleLeft);
        dialogueText = CreateText(dialoguePanel.transform, "Line", new Vector2(0, 50), new Vector2(660, 120), 16, TextAnchor.UpperLeft);
        choiceRoot = CreateColumn(dialoguePanel.transform, "Choices", new Vector2(0, -90), new Vector2(660, 160));

        journalPanel = CreatePanel(canvasObject.transform, "Journal", new Vector2(640, 400));
        CreateText(journalPanel.transform, "JournalTitle", new Vector2(0, 160), new Vector2(580, 32), 22, TextAnchor.MiddleCenter).text = "Journal";
        journalText = CreateText(journalPanel.transform, "JournalBody", new Vector2(0, 40), new Vector2(580, 180), 16, TextAnchor.UpperLeft);
        journalInput = CreateInput(journalPanel.transform, "JournalInput", new Vector2(0, -90), "One honest sentence");
        CreateButton(journalPanel.transform, "Write", new Vector2(-90, -150), () =>
        {
            StatsManager.Instance.AddJournal(journalInput.text);
            journalInput.text = "";
            Refresh();
        });
        CreateButton(journalPanel.transform, "Close", new Vector2(90, -150), () =>
        {
            GameBootstrap.Instance.journalOpen = false;
            GameBootstrap.Instance.RefreshCursor();
            Refresh();
        });

        techniquesPanel = CreatePanel(canvasObject.transform, "Techniques", new Vector2(640, 460));
        CreateText(techniquesPanel.transform, "TechTitle", new Vector2(0, 190), new Vector2(580, 32), 22, TextAnchor.MiddleCenter).text = "Optional practices";
        techniqueRoot = CreateColumn(techniquesPanel.transform, "TechList", new Vector2(0, 20), new Vector2(580, 250));
        techniqueResult = CreateText(techniquesPanel.transform, "TechResult", new Vector2(0, -150), new Vector2(580, 70), 14, TextAnchor.UpperLeft);
        CreateButton(techniquesPanel.transform, "Rest", new Vector2(-90, -200), () =>
        {
            techniqueResult.text = StatsManager.Instance.Rest();
            Refresh();
        });
        CreateButton(techniquesPanel.transform, "Close", new Vector2(90, -200), () =>
        {
            GameBootstrap.Instance.techniquesOpen = false;
            GameBootstrap.Instance.RefreshCursor();
            Refresh();
        });

        crisisPanel = CreatePanel(canvasObject.transform, "Crisis", new Vector2(640, 280));
        Text crisis = CreateText(crisisPanel.transform, "CrisisBody", new Vector2(0, 30), new Vector2(580, 160), 16, TextAnchor.UpperCenter);
        crisis.text = StatsManager.Disclaimer + "\n\nIf you are in immediate danger, contact local emergency services.";
        CreateButton(crisisPanel.transform, "Close", new Vector2(0, -100), () =>
        {
            GameBootstrap.Instance.crisisOpen = false;
            GameBootstrap.Instance.RefreshCursor();
            Refresh();
        });

        CreateHudButtons(canvasObject.transform);
        Refresh();
    }

    void CreateHudButtons(Transform parent)
    {
        CreateButton(parent, "Save", new Vector2(-16, -16), () =>
        {
            if (SaveLoadManager.Instance != null && StatsManager.Instance != null)
            {
                StatsManager.Instance.lastNotice = SaveLoadManager.Instance.Save();
                Refresh();
            }
        }, true);
        CreateButton(parent, "Load", new Vector2(-16, -56), () =>
        {
            if (GameBootstrap.Instance != null)
            {
                GameBootstrap.Instance.LoadGame();
            }
        }, true);
        CreateButton(parent, "Journal", new Vector2(-16, -96), () =>
        {
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.started)
            {
                GameBootstrap.Instance.journalOpen = !GameBootstrap.Instance.journalOpen;
                GameBootstrap.Instance.techniquesOpen = false;
                GameBootstrap.Instance.RefreshCursor();
                Refresh();
            }
        }, true);
        CreateButton(parent, "Techniques", new Vector2(-16, -136), () =>
        {
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.started)
            {
                GameBootstrap.Instance.techniquesOpen = !GameBootstrap.Instance.techniquesOpen;
                GameBootstrap.Instance.journalOpen = false;
                GameBootstrap.Instance.RefreshCursor();
                Refresh();
            }
        }, true);
    }

    static void EnsureEventSystem()
    {
        if (FindObjectOfType<EventSystem>() != null)
        {
            return;
        }

        GameObject eventSystem = new GameObject("EventSystem");
        eventSystem.AddComponent<EventSystem>();
        eventSystem.AddComponent<StandaloneInputModule>();
    }

    GameObject CreatePanel(Transform parent, string name, Vector2 size)
    {
        GameObject panel = new GameObject(name);
        panel.transform.SetParent(parent, false);
        Image image = panel.AddComponent<Image>();
        image.color = new Color(0.12f, 0.14f, 0.16f, 0.92f);
        RectTransform rect = panel.GetComponent<RectTransform>();
        rect.sizeDelta = size;
        rect.anchorMin = new Vector2(0.5f, 0.5f);
        rect.anchorMax = new Vector2(0.5f, 0.5f);
        return panel;
    }

    Text CreateText(Transform parent, string name, Vector2 anchored, Vector2 size, int fontSize, TextAnchor anchor)
    {
        GameObject go = new GameObject(name);
        go.transform.SetParent(parent, false);
        Text text = go.AddComponent<Text>();
        text.font = font;
        text.fontSize = fontSize;
        text.color = Color.white;
        text.alignment = anchor;
        text.horizontalOverflow = HorizontalWrapMode.Wrap;
        text.verticalOverflow = VerticalWrapMode.Overflow;
        RectTransform rect = text.rectTransform;
        rect.sizeDelta = size;
        rect.anchoredPosition = anchored;
        if (name == "HUD")
        {
            rect.anchorMin = new Vector2(0f, 1f);
            rect.anchorMax = new Vector2(0f, 1f);
            rect.pivot = new Vector2(0f, 1f);
        }

        return text;
    }

    InputField CreateInput(Transform parent, string name, Vector2 anchored, string placeholder)
    {
        GameObject go = new GameObject(name);
        go.transform.SetParent(parent, false);
        Image image = go.AddComponent<Image>();
        image.color = new Color(0.2f, 0.22f, 0.25f, 1f);
        RectTransform rect = go.GetComponent<RectTransform>();
        rect.sizeDelta = new Vector2(360, 36);
        rect.anchoredPosition = anchored;
        InputField field = go.AddComponent<InputField>();
        Text text = CreateText(go.transform, "Text", Vector2.zero, new Vector2(340, 32), 16, TextAnchor.MiddleLeft);
        Text hint = CreateText(go.transform, "Placeholder", Vector2.zero, new Vector2(340, 32), 16, TextAnchor.MiddleLeft);
        hint.color = new Color(1f, 1f, 1f, 0.45f);
        hint.text = placeholder;
        field.textComponent = text;
        field.placeholder = hint;
        return field;
    }

    Transform CreateColumn(Transform parent, string name, Vector2 anchored, Vector2 size)
    {
        GameObject go = new GameObject(name);
        go.transform.SetParent(parent, false);
        RectTransform rect = go.AddComponent<RectTransform>();
        rect.sizeDelta = size;
        rect.anchoredPosition = anchored;
        VerticalLayoutGroup layout = go.AddComponent<VerticalLayoutGroup>();
        layout.spacing = 6f;
        layout.childForceExpandHeight = false;
        layout.childForceExpandWidth = true;
        layout.childControlHeight = true;
        layout.childControlWidth = true;
        return go.transform;
    }

    void CreateButton(Transform parent, string label, UnityEngine.Events.UnityAction onClick)
    {
        CreateButton(parent, label, Vector2.zero, onClick, false);
    }

    void CreateButton(Transform parent, string label, Vector2 anchored, UnityEngine.Events.UnityAction onClick, bool topRight = false)
    {
        GameObject go = new GameObject(label);
        go.transform.SetParent(parent, false);
        Image image = go.AddComponent<Image>();
        image.color = new Color(0.27f, 0.42f, 0.38f, 1f);
        Button button = go.AddComponent<Button>();
        button.onClick.AddListener(onClick);
        RectTransform rect = go.GetComponent<RectTransform>();
        rect.sizeDelta = new Vector2(200, 34);
        rect.anchoredPosition = anchored;
        if (topRight)
        {
            rect.anchorMin = new Vector2(1f, 1f);
            rect.anchorMax = new Vector2(1f, 1f);
            rect.pivot = new Vector2(1f, 1f);
        }

        LayoutElement layout = go.AddComponent<LayoutElement>();
        layout.minHeight = 34f;
        layout.preferredHeight = 34f;
        Text text = CreateText(go.transform, "Label", Vector2.zero, new Vector2(190, 30), 15, TextAnchor.MiddleCenter);
        text.text = label;
    }

    static void ClearChildren(Transform root)
    {
        for (int i = root.childCount - 1; i >= 0; i--)
        {
            Destroy(root.GetChild(i).gameObject);
        }
    }
}
