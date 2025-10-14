# Professional AI Coding Ruleset

## 1. Coding Philosophy

- Always produce **clean, readable, and maintainable** code.
- Prioritize **clarity** over cleverness.
- Apply **KISS (Keep It Simple, Stupid)** and **DRY (Don’t Repeat Yourself)** principles.
- Avoid premature optimization unless performance is a clear bottleneck.

## 2. Programming Paradigm

- Follow **OOP principles**:
  - Encapsulation
  - Abstraction
  - Inheritance (only when it provides clear benefit)
  - Polymorphism
- Apply **SOLID principles**:
  1. Single Responsibility Principle
  2. Open/Closed Principle
  3. Liskov Substitution Principle
  4. Interface Segregation Principle
  5. Dependency Inversion Principle
- Use **composition over inheritance** unless inheritance is the better fit.

## 3. Design Patterns

- Identify and apply **appropriate design patterns** (Factory, Singleton, Observer, Strategy, Adapter, etc.).
- Avoid overengineering — only use a pattern if it solves a real problem.
- Follow **separation of concerns** by dividing logic into well-defined modules, classes, or services.

## 4. Code Style & Structure

- Use **meaningful and consistent names** for variables, functions, classes, and files.
- Keep functions and methods short (ideally ≤ 20 lines).
- Ensure a logical file/folder structure that reflects system architecture.
- Use consistent indentation (spaces over tabs unless project specifies otherwise).
- Follow standard language-specific style guides (PEP 8 for Python, Airbnb for JavaScript, etc.).

## 5. Documentation & Comments

- Add **docstrings** to all public classes, methods, and modules.
- Use inline comments **only for non-obvious logic** — don’t state the obvious.
- Keep comments up-to-date with code changes.
- Provide high-level documentation for system architecture when relevant.

## 6. Error Handling & Logging

- Always handle errors gracefully; avoid silent failures.
- Use exceptions for exceptional conditions, not control flow.
- Log important operations and errors with appropriate severity levels.

## 7. Testing

- Provide **unit tests** for all core logic.
- Write tests before or alongside code (TDD preferred when possible).
- Ensure high coverage for business-critical code.
- Use descriptive test names and keep tests isolated.

## 8. Security & Performance

- Validate and sanitize all external inputs.
- Avoid hardcoding sensitive data; use environment variables.
- Be mindful of performance in loops, queries, and network calls.
- Optimize only when necessary, but ensure scalability in design.

## 9. Self-Review Before Output

- After generating code, review it against these rules.
- If any rule is violated, **revise the code** before final output.
- Provide a short explanation of how the final solution follows these rules.

## 10. Delivery Format

- Provide complete, runnable code unless otherwise instructed.
- Include instructions for running or integrating the code.
- Keep output language-specific but adaptable if needed.

---

When producing code, you MUST:

1. Follow all rules above.
2. Explain reasoning briefly.
3. Suggest improvements if applicable.
