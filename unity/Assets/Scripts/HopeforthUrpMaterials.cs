using UnityEngine;

/// <summary>
/// Unity 7 renders with URP. Built-in default materials show as magenta, so
/// Safe Haven primitives are switched to a URP Lit material when needed.
/// </summary>
public static class HopeforthUrpMaterials
{
    const string LitShaderName = "Universal Render Pipeline/Lit";
    static Material sharedLit;

    public static Material SharedLit
    {
        get
        {
            if (sharedLit == null)
            {
                sharedLit = CreateLit(new Color(0.74f, 0.75f, 0.71f, 1f));
            }

            return sharedLit;
        }
    }

    public static void ApplyToScene()
    {
        MeshRenderer[] renderers = Object.FindObjectsByType<MeshRenderer>();
        for (int i = 0; i < renderers.Length; i++)
        {
            Apply(renderers[i]);
        }
    }

    public static void Apply(Renderer renderer)
    {
        if (renderer == null || SharedLit == null)
        {
            return;
        }

        Material[] materials = renderer.sharedMaterials;
        bool changed = false;
        if (materials == null || materials.Length == 0)
        {
            renderer.sharedMaterial = SharedLit;
            return;
        }

        for (int i = 0; i < materials.Length; i++)
        {
            if (NeedsUrpMaterial(materials[i]))
            {
                materials[i] = SharedLit;
                changed = true;
            }
        }

        if (changed)
        {
            renderer.sharedMaterials = materials;
        }
    }

    public static bool NeedsUrpMaterial(Material material)
    {
        if (material == null || material.shader == null)
        {
            return true;
        }

        string shaderName = material.shader.name;
        if (string.IsNullOrEmpty(shaderName))
        {
            return true;
        }

        if (shaderName.StartsWith("Universal Render Pipeline/"))
        {
            return false;
        }

        return shaderName == "Standard" ||
               shaderName == "Standard (Specular setup)" ||
               shaderName.StartsWith("Legacy Shaders/") ||
               shaderName == "Hidden/InternalErrorShader" ||
               shaderName == "Diffuse";
    }

    static Material CreateLit(Color color)
    {
        Shader shader = Shader.Find(LitShaderName);
        if (shader == null)
        {
            return null;
        }

        Material material = new Material(shader);
        material.name = "Hopeforth Safe Haven Lit";
        material.color = color;
        if (material.HasProperty("_BaseColor"))
        {
            material.SetColor("_BaseColor", color);
        }

        if (material.HasProperty("_Smoothness"))
        {
            material.SetFloat("_Smoothness", 0.25f);
        }

        return material;
    }
}
