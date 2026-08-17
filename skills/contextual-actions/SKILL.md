---
name: contextual-actions
description: Use when a substantive Telegram reply could benefit from situation-specific follow-up buttons that return to normal OpenClaw reasoning.
---

# Contextual actions

Write a complete standalone message first. Then consider what the recipient is most likely to ask next from the current facts. For substantive Telegram replies, prefer a few useful contextual actions when they save real effort; zero is correct when no honest useful action exists.

Give `contextual_actions_prepare` a flat list of concise human labels and self-contained natural-language requests. When a later reasoning turn needs stable locators that should not be reconstructed from prose, add only the smallest useful flat scalar `context`; it is not authorization or a trusted claim. Let the plugin render two per row. Do not use a fixed label catalog, invent routing identifiers, or send the same card separately.

Contextual actions inspect, explain, compare, revise, or prepare through normal reasoning. They are not approval and never replace a domain-owned Send, Approve, Cancel, payment, deletion, or other transaction callback.
