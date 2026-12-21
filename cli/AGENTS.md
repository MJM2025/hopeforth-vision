# Mental Health RPG — Grok Build Handoff

## Project Goal
Build a supportive, fictional text-based RPG focused on emotional awareness, coping skills, and self-reflection. This is **not therapy**. Always include clear disclaimers and crisis resources.

## Current Foundation
The codebase has:
- Player stats (mood, energy, resilience, awareness)
- Techniques system
- Branching dialogue engine with conditions and effects
- Basic quest structure
- Journal
- Relationship tracking
- JSON-driven content (easy to expand)

## Your Task (Grok Build)
Expand this into a complete, lifelike mental health RPG. Prioritize:

1. **Content expansion**
   - Add 4–6 more characters with distinct personalities
   - Create multiple branching dialogue trees (anxiety, boundaries, self-compassion, grief, inner critic, etc.)
   - Add more locations
   - Design longer quest lines with emotional progression

2. **Systems**
   - Implement a proper save/load system (JSON is fine)
   - Upgrade the quest system so dialogue can advance, branch, or complete quests
   - Deepen emotional simulation (mood recovery, triggers, lasting effects)
   - Expand the techniques library

3. **Quality**
   - Keep the tone warm, non-judgmental, and supportive
   - Evidence-informed approaches (grounding, CBT-style thought work, self-compassion, ACT-inspired)
   - Never diagnostic or clinical
   - Always surface crisis resources

4. **Structure**
   - Keep the modular design
   - Prefer JSON for content so it stays easy to edit
   - Add comments where logic is non-obvious

## How to Start
1. Review the existing code in `game/` and content in `data/`.
2. Propose a short plan for the first expansion (new character + dialogue + save system).
3. Implement it step by step.
4. Test by running `python main.py`.

## Safety Rules
- Never provide methods for self-harm.
- Always include the disclaimer.
- Direct users in crisis to real resources (988, local emergency services).
