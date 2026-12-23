# Backlog

New features and major enhancements for later.

## forma

### Async validation

Let `validate` return a promise, for checks on a server such as "is this email taken?".

- `state.isValidating` is `true` while the check runs, so a form can disable its submit button.
- `submit()` waits for the result.
- If a value changes during the check, the old result is ignored.
- A sync `validate` keeps working as it does today.

To decide:

- Support it in `FormaValidator` too?
- What happens when the check fails, for example when the connection is lost?
- How to avoid a server call on every key press?
