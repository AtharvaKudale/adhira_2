# Redesigning an existing interface

Load when asked to improve, modernise, polish or redesign something that already exists, including "make this look better" and "this looks AI-generated". The hard part is knowing what to keep.

### Look before touching anything
* **Confidence Level**: Requirement
* **Purpose**: Fix the real problems instead of restyling at random.
* **Constraint**: Run it. Capture the main screens at 390×844 and 1440×780 in each theme, and keep them as the "before". Run `scripts/check-ui.mjs` on the source and the page. Click through the primary task. Read `DESIGN.md` if there is one, then the tokens, components and recent commits: they record what the owner already chose on purpose.
* **Example**:
  * **Bad**: Reading one component, then swapping fonts and radii everywhere.
  * **Good**: "The sign-up button sits below a 900px illustration on phones" is found in the first screenshot.

### Agree on the size of the change
* **Confidence Level**: Pattern
* **Purpose**: Match effort and risk to the request.
* **Constraint**: Pick the smallest level that solves the problem and say which one you picked.

| Level | Changes | Choose when |
| --- | --- | --- |
| Polish | Spacing, type scale, contrast, states, alignment | The structure works and it feels unfinished |
| Recompose | Section order, hierarchy, hero, what each screen leads with | People miss the point or the main action |
| Redirect | New direction: type, colour, surfaces and visuals | The look is wrong for the audience, or the user asked for a new one |

* **Exceptions**: A plain "redesign this" permits Redirect. "Clean this up" does not.

### List what stays
* **Confidence Level**: Requirement
* **Purpose**: Protect what already works.
* **Constraint**: Write down the logo, brand colours, product name, URLs and anchors, analytics hooks, form fields, legal copy, working behaviour and anything the owner recently decided. Change one only with a reason you can state. Keep search-relevant headings and metadata unless they are wrong.

### Fix in order of consequence
* **Confidence Level**: Pattern
* **Purpose**: Spend effort where a visitor notices.
* **Constraint**: Work down this list. Stop when the remaining items are taste.
  1. Broken or misleading: overflow, unreadable text, dead links, invented proof.
  2. The first screen: can a stranger say what this is and what to do next?
  3. The visual that carries the page: does it show the product, or decorate it?
  4. Repetition: the same fact, number or card shape said twice. Remove before adding.
  5. Rhythm and type: one scale, consistent section spacing, headline wraps.
  6. Unconsidered defaults from the [reject gate](anti-slop-rules.md).
  7. States, motion and small details.
* **Example**:
  * **Bad**: Adding a gradient, a stats strip and scroll animations to an unclear page.
  * **Good**: Deleting two of three stat strips, then giving the hero one real product view.

### Replace the cause, not the symptom
* **Confidence Level**: Taste hypothesis
* **Purpose**: Avoid trading one generic look for another.
* **Reasoning**: Swapping purple for cream, or Inter for a serif, leaves the same template underneath.
* **Constraint**: When a page feels generic, first ask what only this product could show: its real output, its data, its vocabulary, its customers' situation. Build the composition around that, then pick type and colour to suit.

### Show the difference
* **Confidence Level**: Requirement
* **Purpose**: Let the owner judge the change.
* **Constraint**: Capture the same views after. Report what changed and why, what you deliberately kept, checker results before and after, and anything not checked. Do not claim better conversion or performance without measurements.

When they react to it, follow [feedback and record](feedback-and-record.md).
