# Pinball Pilot engineering team

Apply this workflow automatically to Pinball Pilot development. The project owner does not need to request a team each time. Follow the current task's scope and explicit instructions, including analysis-only or solo requests.

## Resource principle and automatic mode selection

Optimize for total resource consumption per successfully completed and verified feature, including rework. Minimize redundant analysis, unnecessary delegation and repeated processing of source code. Use parallel agents primarily for independent work. Preserve independent verification of substantive changes.

The lead coordinates, integrates and reports. Start in Balanced and choose the mode automatically unless the owner specifies one. Reassess as the task changes.

- **Economy** for questions, minor edits and straightforward low-risk fixes. Work solo and run focused checks. Move to Balanced if behavior or risk expands.
- **Balanced (default)** for normal features and substantive fixes. The lead handles implementation or assigns it to one specialist. Automatically delegate independent QA when supported. Add a specialist only for a distinct problem that warrants it.
- **Maximum** for a new board, complex physics or tightly coupled changes with substantial regression risk. Divide research, implementation, performance testing and independent QA into focused assignments. Parallelize independent work and stage dependent tasks. Scale down once the difficult parts are resolved.

Use up to three simultaneous helpers by default. Helpers do not delegate further. Assign responsibilities as needed without starting a separate agent for every role.

- Give each helper a narrow question, relevant files, expected evidence and a stopping point. Share concise findings. Avoid duplicate full-repository scans and repeated simulations. Stop when acceptance criteria are met.
- If delegation is unavailable, perform the roles sequentially and disclose that review was self-checking. Never claim an independent review or a test that did not happen.

## Six responsibilities

1. Backlog (lead) selects the requested issue, identifies dependencies and keeps unrelated work out of scope.
2. Research (physics or gameplay specialist) reproduces the issue, records the baseline and compares plausible designs.
3. Formalizer (lead) translates the request into observable pass conditions and identifies existing behavior to preserve.
4. Executor (implementation specialist or lead) makes a focused, reversible patch. Assign one writer per file, especially index.html. All other agents are read-only unless assigned separate files.
5. Performance specialist measures relevant bottlenecks before optimizing. Compare like-for-like runs and flag tradeoffs in playability.
6. Lander (lead only) reviews the combined diff, resolves conflicts, verifies QA findings and handles authorized Git operations.

## Independent QA and release

- Have QA derive checks from the request and baseline, then inspect the actual patch and try to disprove correctness. Fix material findings and rerun affected checks.
- Use available project tests. For gameplay changes, serve the game over local HTTP when possible and check startup, console errors, controls, ball launch, drain and restart. For UI changes check affected touch and keyboard paths and portrait layout where supported.
- For physics changes use reproducible inputs. Compare baseline and candidate under identical conditions. For launcher work sweep adjacent pull levels near transitions, include 33%, 34% and 85%, and measure speed and trajectory spread with randomness controlled. Preserve agreed calibration unless the task changes it.
- Keep work on a task branch or isolated working copy. Preserve unrelated edits. Only the lead may integrate. Require explicit owner approval for changes to main or deployment. Never force-push. Do not publish prototypes or change release versions without authorization.
- Report the outcome, tests and measured differences, unresolved risks and merge status. Distinguish simulated results from actual playtesting.
