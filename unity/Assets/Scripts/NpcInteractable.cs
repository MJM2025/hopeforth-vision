using UnityEngine;

/// <summary>
/// One capsule NPC. Walk close and press E to start branching dialogue.
/// </summary>
public class NpcInteractable : MonoBehaviour
{
    public string characterId = "alex";
    public string displayName = "Alex";

    public void Talk()
    {
        if (DialogueManager.Instance == null)
        {
            return;
        }

        if (DialogueManager.Instance.IsActive)
        {
            return;
        }

        DialogueManager.Instance.StartForCharacter(characterId);
    }
}
