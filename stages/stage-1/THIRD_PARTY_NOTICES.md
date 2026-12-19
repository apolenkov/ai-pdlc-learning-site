# Third-party notices

The course text, examples and the repository check are covered by [LICENSE](LICENSE).

## OpenSpec agent skills

These files are output of the OpenSpec CLI (`openspec update`, OpenSpec 2.3.0) and are kept unchanged for step 3 of the course:

- `.agents/skills/openspec/` (router skill and its references)
- `.agents/skills/openspec-explore/`
- `.agents/skills/openspec-propose/`
- `.agents/skills/openspec-update-change/`
- `.agents/skills/.openspec-target`

Only the planning skills are installed. The router skill lists the full OpenSpec set, including `openspec-apply-change`; when a listed skill is missing, the router stops and says which skill to add. Implementation (Apply) is out of scope for this course step, as [AGENTS.md](AGENTS.md) states.

Source: [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec), MIT License:

```text
MIT License

Copyright (c) 2025 FISSION AI INC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
