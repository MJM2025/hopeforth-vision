#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.PackageManager;
using UnityEditor.PackageManager.Requests;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

/// <summary>
/// First open on Unity 7: install the editor's URP package, assign the
/// pipeline asset, and point Safe Haven renderers at the URP Lit material.
/// This does not enter Play Mode.
/// </summary>
[InitializeOnLoad]
public static class HopeforthUnity7Setup
{
    const string PackageName = "com.unity.render-pipelines.universal";
    const string PipelinePath = "Assets/Settings/HopeforthUrpPipeline.asset";
    const string RendererPath = "Assets/Settings/HopeforthUrpRenderer.asset";
    const string MaterialPath = "Assets/Materials/SafeHavenLit.mat";
    const string ScenePath = "Assets/Scenes/SafeHaven.unity";
    const string SessionKey = "HopeforthUnity7Setup.Ran";

    static AddRequest addRequest;

    static HopeforthUnity7Setup()
    {
        EditorApplication.delayCall += Run;
    }

    [MenuItem("Hopeforth/Set Up Unity 7 Rendering")]
    public static void RunFromMenu()
    {
        SessionState.SetBool(SessionKey, false);
        Run();
    }

    static void Run()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode)
        {
            return;
        }

        if (!PackageInstalled())
        {
            BeginPackageInstall();
            return;
        }

        if (SessionState.GetBool(SessionKey, false))
        {
            AssignPipelineIfNeeded();
            return;
        }

        EnsurePipelineAssets();
        AssignPipelineIfNeeded();
        EnsureSceneMaterials();
        if (AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>(PipelinePath) != null &&
            GraphicsSettings.defaultRenderPipeline != null)
        {
            SessionState.SetBool(SessionKey, true);
        }
    }

    static bool PackageInstalled()
    {
        string manifestPath = Path.Combine(Directory.GetCurrentDirectory(), "Packages/manifest.json");
        if (!File.Exists(manifestPath))
        {
            return false;
        }

        string manifest = File.ReadAllText(manifestPath);
        return manifest.IndexOf("\"" + PackageName + "\"", StringComparison.Ordinal) >= 0;
    }

    static void BeginPackageInstall()
    {
        if (addRequest != null)
        {
            return;
        }

        Debug.Log("Hopeforth: installing the Universal Render Pipeline for Unity 7.");
        addRequest = Client.Add(PackageName);
        EditorApplication.update += PollPackageInstall;
    }

    static void PollPackageInstall()
    {
        if (addRequest == null || !addRequest.IsCompleted)
        {
            return;
        }

        EditorApplication.update -= PollPackageInstall;
        if (addRequest.Status == StatusCode.Success)
        {
            Debug.Log("Hopeforth: Universal Render Pipeline installed. Unity will reload scripts.");
        }
        else
        {
            string message = addRequest.Error != null ? addRequest.Error.message : "unknown error";
            Debug.LogError("Hopeforth: could not install the Universal Render Pipeline. " + message);
        }

        addRequest = null;
    }

    static void EnsurePipelineAssets()
    {
        RenderPipelineAsset pipeline = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>(PipelinePath);
        ScriptableObject renderer = AssetDatabase.LoadAssetAtPath<ScriptableObject>(RendererPath);
        if (pipeline != null && renderer != null)
        {
            return;
        }

        Type rendererType = FindType("UnityEngine.Rendering.Universal.UniversalRendererData");
        Type pipelineType = FindType("UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset");
        if (rendererType == null || pipelineType == null)
        {
            Debug.LogWarning("Hopeforth: URP types are not loaded yet. Reopen the project after Package Manager finishes.");
            return;
        }

        if (!AssetDatabase.IsValidFolder("Assets/Settings"))
        {
            AssetDatabase.CreateFolder("Assets", "Settings");
        }

        if (renderer == null)
        {
            renderer = ScriptableObject.CreateInstance(rendererType);
            AssetDatabase.CreateAsset(renderer, RendererPath);
        }

        if (pipeline == null)
        {
            pipeline = CreatePipeline(pipelineType, renderer);
            if (pipeline != null)
            {
                AssetDatabase.CreateAsset(pipeline, PipelinePath);
            }
        }

        AssetDatabase.SaveAssets();
    }

    static RenderPipelineAsset CreatePipeline(Type pipelineType, ScriptableObject renderer)
    {
        var create = pipelineType.GetMethod("Create", new[] { renderer.GetType() });
        if (create == null)
        {
            create = pipelineType.GetMethod("Create", new[] { typeof(ScriptableObject) });
        }

        if (create != null)
        {
            return create.Invoke(null, new object[] { renderer }) as RenderPipelineAsset;
        }

        RenderPipelineAsset pipeline = ScriptableObject.CreateInstance(pipelineType) as RenderPipelineAsset;
        if (pipeline == null)
        {
            return null;
        }

        SerializedObject serialized = new SerializedObject(pipeline);
        SerializedProperty list = serialized.FindProperty("m_RendererDataList");
        if (list != null)
        {
            list.arraySize = 1;
            list.GetArrayElementAtIndex(0).objectReferenceValue = renderer;
            serialized.ApplyModifiedPropertiesWithoutUndo();
        }

        return pipeline;
    }

    static void AssignPipelineIfNeeded()
    {
        RenderPipelineAsset pipeline = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>(PipelinePath);
        if (pipeline == null)
        {
            return;
        }

        if (GraphicsSettings.defaultRenderPipeline != pipeline)
        {
            GraphicsSettings.defaultRenderPipeline = pipeline;
        }

        int current = QualitySettings.GetQualityLevel();
        for (int i = 0; i < QualitySettings.names.Length; i++)
        {
            QualitySettings.SetQualityLevel(i, false);
            if (QualitySettings.renderPipeline != pipeline)
            {
                QualitySettings.renderPipeline = pipeline;
            }
        }

        QualitySettings.SetQualityLevel(current, false);
    }

    static void EnsureSceneMaterials()
    {
        Material lit = AssetDatabase.LoadAssetAtPath<Material>(MaterialPath);
        if (lit == null)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null)
            {
                return;
            }

            if (!AssetDatabase.IsValidFolder("Assets/Materials"))
            {
                AssetDatabase.CreateFolder("Assets", "Materials");
            }

            lit = new Material(shader);
            lit.name = "SafeHavenLit";
            Color color = new Color(0.74f, 0.75f, 0.71f, 1f);
            lit.color = color;
            if (lit.HasProperty("_BaseColor"))
            {
                lit.SetColor("_BaseColor", color);
            }

            AssetDatabase.CreateAsset(lit, MaterialPath);
        }

        Scene scene = SceneManager.GetActiveScene();
        if (scene.path != ScenePath)
        {
            return;
        }

        bool changed = false;
        MeshRenderer[] renderers = UnityEngine.Object.FindObjectsByType<MeshRenderer>();
        for (int i = 0; i < renderers.Length; i++)
        {
            MeshRenderer renderer = renderers[i];
            Material[] materials = renderer.sharedMaterials;
            bool rendererChanged = materials == null || materials.Length == 0;
            if (!rendererChanged)
            {
                for (int m = 0; m < materials.Length; m++)
                {
                    if (HopeforthUrpMaterials.NeedsUrpMaterial(materials[m]))
                    {
                        materials[m] = lit;
                        rendererChanged = true;
                    }
                }
            }

            if (rendererChanged)
            {
                renderer.sharedMaterials = materials == null || materials.Length == 0
                    ? new[] { lit }
                    : materials;
                EditorUtility.SetDirty(renderer);
                changed = true;
            }
        }

        if (changed)
        {
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
        }
    }

    static Type FindType(string fullName)
    {
        foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
        {
            Type type = assembly.GetType(fullName);
            if (type != null)
            {
                return type;
            }
        }

        return null;
    }
}
#endif
