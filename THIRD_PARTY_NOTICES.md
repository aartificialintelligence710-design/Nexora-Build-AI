# Third-party notices and provenance

The [MIT license](LICENSE) covers original Nexora source and documentation to the extent the contributors hold the rights. Keep the copyright and permission notice with copies and substantial portions. Separately supplied software, models, data and trademarks retain their respective terms.

## Files in this repository

- The application uses Node built-ins and local modules. The package manifest declares no runtime packages. The repository contains no installed dependency tree, browser distribution, model weights, external advisory dataset or inference binary.
- [Form & Field](examples/form-field.json) is identified in the project as a Codex-authored example. It declares no package dependencies and includes CSS artwork and synthetic inputs. [OpenAI terms](https://openai.com/policies/terms-of-use/) describe output rights and the possibility of similar outputs.
- The [benchmark screenshots](benchmarks/README.md) show passive browser projections of local model responses to synthetic briefs. They are diagnostic evidence. The example names and placeholder copyright lines appear in the generated pages. The repository contains no external photographs or embedded font files in these examples.

## Tools and data obtained separately

| Component | Use and terms |
| --- | --- |
| [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) | Runtime. Its distribution includes its own license and third-party notices. |
| [Playwright](https://github.com/microsoft/playwright/blob/main/LICENSE) | Optional browser tests and visual checks, Apache-2.0. Chrome and Edge are installed separately under their vendors' terms. |
| [llama.cpp b13171](https://github.com/ggml-org/llama.cpp/blob/b13171/LICENSE) | Optional Windows inference runtime, MIT. Preserve the ggml authors' notice and applicable component notices if distributing binaries. |
| [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67) | Optional Q4_K_M model, Apache-2.0 at the linked revision. |
| [GitHub Advisory Database](https://github.com/github/advisory-database) | Optional offline subset under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the source, link the license and identify changes to any data you redistribute. |

Cloud providers and paid services have separate terms. Product names identify compatible tools. Review license and notice requirements again before bundling new dependencies, example assets or data.
