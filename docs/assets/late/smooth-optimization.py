"""MATH-224: Smooth optimization, constraints, and nonconvexity.

Requirements: Python 3, NumPy, SciPy, Matplotlib.
Run: python smooth-optimization.py
Save figures without opening windows:
    python smooth-optimization.py --no-show --save-dir smooth_figures

Every objective below is MINIMIZED. For likelihood problems, use f = -log L.
The browser demos are small teaching implementations; SciPy may take a
slightly different path because its line search and stopping rules differ.
"""
from pathlib import Path
import argparse
import numpy as np
from scipy.optimize import minimize

A = np.array([[4.0, 1.0], [1.0, 3.0]])
b = np.array([1.0, 2.0])


def quadratic(x, matrix=A, linear=b):
    x = np.asarray(x, dtype=float)
    return float(0.5 * x @ matrix @ x - linear @ x)


def quadratic_gradient(x, matrix=A, linear=b):
    return matrix @ np.asarray(x, dtype=float) - linear


def solve_quadratic(matrix, linear, x0, method="exact", alpha=0.25,
                    tol=1e-9, max_iter=200):
    """Fixed GD, exact-line-search GD, or full Newton on an SPD quadratic.

    Status is explicit: reaching max_iter is not called convergence.
    The exact step formula is evaluated only when the gradient is nonzero.
    """
    matrix = np.asarray(matrix, dtype=float)
    linear = np.asarray(linear, dtype=float)
    x = np.asarray(x0, dtype=float).copy()
    if matrix.shape != (x.size, x.size) or linear.shape != x.shape:
        raise ValueError("The matrix, vector, and initial point have incompatible shapes.")
    if not np.allclose(matrix, matrix.T) or np.linalg.eigvalsh(matrix).min() <= 0:
        raise ValueError("This exercise requires a symmetric positive-definite matrix.")
    if method not in {"fixed", "exact", "newton"}:
        raise ValueError("Choose fixed, exact, or newton.")
    if alpha <= 0 or max_iter < 1 or tol <= 0:
        raise ValueError("alpha, max_iter, and tol must be positive.")
    path, steps = [x.copy()], []
    status = "maximum iterations reached"
    for _ in range(max_iter):
        g = matrix @ x - linear
        if np.linalg.norm(g) <= tol:
            status = "gradient tolerance reached"
            break
        if method == "newton":
            direction = np.linalg.solve(matrix, -g)  # do not form an inverse
            step = 1.0
        else:
            direction = -g
            step = float(g @ g / (g @ matrix @ g)) if method == "exact" else alpha
        x = x + step * direction
        if not np.all(np.isfinite(x)) or np.linalg.norm(x) > 1e8:
            status = "divergence safeguard triggered"
            break
        path.append(x.copy())
        steps.append(step)
    if np.all(np.isfinite(x)) and np.linalg.norm(matrix @ x - linear) <= tol:
        status = "gradient tolerance reached"
    return {"path": np.array(path), "steps": np.array(steps),
            "status": status, "iterations": len(steps)}


def fit_bfgs(matrix=A, linear=b, x0=None):
    """SciPy BFGS uses objective and gradient evaluations, not a supplied Hessian."""
    if x0 is None:
        x0 = np.zeros(len(linear))
    path = [np.array(x0, dtype=float)]
    result = minimize(
        lambda x: quadratic(x, matrix, linear), x0,
        jac=lambda x: quadratic_gradient(x, matrix, linear),
        method="BFGS", callback=lambda x: path.append(x.copy()),
        options={"gtol": 1e-9, "maxiter": 200},
    )
    return result, np.array(path)


def equality_example():
    """Minimize x^2+y^2 subject to x+y=1 using the Lagrange equations."""
    # Unknowns are x, y, nu. Equality multipliers can have either sign.
    system = np.array([[2.0, 0.0, 1.0],
                       [0.0, 2.0, 1.0],
                       [1.0, 1.0, 0.0]])
    return np.linalg.solve(system, np.array([0.0, 0.0, 1.0]))


def bound_example(c=1.0):
    """Minimize (x-2)^2 subject to g(x)=x-c <= 0.

    At c=2 the constraint is active but the multiplier is zero.
    """
    x = min(2.0, float(c))
    multiplier = max(0.0, 2.0 * (2.0 - c))
    residuals = {
        "stationarity": 2.0 * (x - 2.0) + multiplier,
        "primal_violation": max(x - c, 0.0),
        "dual_violation": max(-multiplier, 0.0),
        "complementarity": multiplier * (x - c),
    }
    return x, multiplier, residuals


def double_well(x):
    return 0.25 * np.asarray(x)**4 - 0.5 * np.asarray(x)**2 + 0.15 * np.asarray(x)


def double_well_gradient(x):
    return x**3 - x + 0.15


def double_well_hessian(x):
    return 3.0 * x**2 - 1.0


def backtracking_gd(x0, alpha0=0.25, tol=1e-8, max_iter=1000):
    """Scalar gradient descent with Armijo backtracking on the double well.

    A tiny gradient is a stationarity test, not a minimum certificate.
    We classify the endpoint using the second derivative afterward.
    """
    x = float(x0)
    path, steps = [x], []
    status = "maximum iterations reached"
    for _ in range(max_iter):
        g = double_well_gradient(x)
        if abs(g) <= tol:
            status = "gradient tolerance reached"
            break
        step = alpha0
        accepted = False
        for _ in range(60):
            trial = x - step * g
            if np.isfinite(trial) and double_well(trial) <= double_well(x) - 1e-4 * step * g*g:
                accepted = True
                break
            step *= 0.5
        if not accepted:
            status = "line search failed"
            break
        x = float(trial)
        path.append(x)
        steps.append(step)
    if abs(double_well_gradient(x)) <= tol:
        status = "gradient tolerance reached"
    curvature = double_well_hessian(x)
    if abs(double_well_gradient(x)) > 1e-6:
        classification = "not yet stationary"
    elif curvature > 1e-7:
        classification = "strict local minimum"
    elif curvature < -1e-7:
        classification = "strict local maximum"
    else:
        classification = "second-derivative test inconclusive"
    return {"path": np.array(path), "steps": np.array(steps), "x": x,
            "f": float(double_well(x)), "gradient": double_well_gradient(x),
            "status": status, "classification": classification}


def make_figures():
    import matplotlib.pyplot as plt
    figures = {}
    optimum = np.linalg.solve(A, b)
    paths = {m: solve_quadratic(A, b, [0, 0], m, max_iter=20)["path"]
             for m in ("fixed", "exact", "newton")}
    bfgs_result, paths["BFGS"] = fit_bfgs()
    xx, yy = np.meshgrid(np.linspace(-0.55, 0.65, 160), np.linspace(-0.25, 1.05, 160))
    zz = 0.5*(4*xx*xx + 2*xx*yy + 3*yy*yy) - xx - 2*yy
    fig, ax = plt.subplots(figsize=(7, 5))
    ax.contour(xx, yy, zz, levels=14, colors="#bdc7d5", linewidths=0.7)
    for method, path in paths.items():
        ax.plot(path[:, 0], path[:, 1], ".-", label=method)
    ax.plot(*optimum, "k*", ms=13, label="exact minimizer")
    ax.set(xlabel="x1", ylabel="x2", title="One quadratic, four update rules")
    ax.set_aspect("equal", adjustable="box")
    ax.legend(); fig.tight_layout(); figures["quadratic_paths"] = fig

    fig, ax = plt.subplots(figsize=(7, 4.5))
    t = np.linspace(-1.7, 1.7, 350)
    a, z = -0.5, 1.0
    ga, gz = a**3+a, z**3+z
    curvature = (gz-ga)/(z-a)
    ax.plot(t, t**3+t, label="gradient f'(t) = t³+t")
    ax.plot(t, ga+curvature*(t-a), "--", label=f"secant slope B = {curvature:.2f}")
    ax.scatter([a,z],[ga,gz])
    ax.set(xlabel="t", ylabel="gradient", title="Curvature estimated from two gradients")
    ax.legend(); fig.tight_layout(); figures["secant_curvature"] = fig

    fig, ax = plt.subplots(figsize=(7, 4.5))
    t = np.linspace(-1, 4, 400); c = 1.0
    x, multiplier, _ = bound_example(c)
    ax.plot(t, (t-2)**2, label="f(x)=(x-2)²")
    ax.axvspan(-1, c, alpha=.12, color="green", label="feasible: x ≤ 1")
    ax.axvline(c, color="gray", ls="--")
    ax.scatter([x], [(x-2)**2], c="green", zorder=4)
    ax.set(xlabel="x", ylabel="f(x)", title=f"Constrained optimum x={x:g}, multiplier={multiplier:g}")
    ax.legend(); fig.tight_layout(); figures["kkt_bound"] = fig

    fig, ax = plt.subplots(figsize=(7, 4.5))
    t = np.linspace(-1.8, 1.8, 500)
    ax.plot(t, double_well(t), color="#263c55", label="double-well objective")
    for start in (-1.5, 0.0, 0.5, 1.5):
        run = backtracking_gd(start)
        path = run["path"]
        ax.plot(path, double_well(path), ".-", alpha=.7, label=f"start {start:g}")
    stationary = np.sort(np.roots([1,0,-1,.15]).real)
    ax.scatter(stationary, double_well(stationary), marker="x", color="black", zorder=5)
    ax.set(xlabel="x", ylabel="f(x)", title="Different starts can lead to different local minima")
    ax.legend(); fig.tight_layout(); figures["nonconvex_multistart"] = fig
    return figures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--save-dir", type=Path, help="Save PNG figures in this directory.")
    parser.add_argument("--no-show", action="store_true", help="Do not open plot windows.")
    args = parser.parse_args()
    if args.no_show:
        import matplotlib
        matplotlib.use("Agg")
    optimum = np.linalg.solve(A, b)
    print("Quadratic minimizer:", optimum)
    print("Eigenvalues:", np.linalg.eigvalsh(A))
    print("Fixed GD: choose 0 < alpha <", 2 / np.linalg.eigvalsh(A).max())
    for method in ("fixed", "exact", "newton"):
        result = solve_quadratic(A, b, [0, 0], method)
        endpoint = result["path"][-1]
        print(f"{method:>7}: x={endpoint}, steps={result['iterations']}, {result['status']}")
    result, _ = fit_bfgs()
    print("BFGS:", result.x, "success =", result.success, "message =", result.message)
    print("Equality (x,y,nu):", equality_example())
    for c in (1.0, 2.0, 3.0):
        x, multiplier, residuals = bound_example(c)
        print(f"Bound c={c:g}: x={x:g}, multiplier={multiplier:g}, residuals={residuals}")
    starts = [-1.5, -0.5, 0.0, 0.5, 1.5]
    runs = [backtracking_gd(start) for start in starts]
    print("\nNonconvex multistart (no global guarantee from multistart alone):")
    for start, run in zip(starts, runs):
        print(f"start={start: .1f}: x={run['x']: .8f}, f={run['f']: .8f}; "
              f"{run['classification']}; {run['status']}")
    candidates = [run for run in runs if run["classification"] == "strict local minimum"]
    if candidates:
        best = min(candidates, key=lambda run: run["f"])
        print("Best local minimum found:", best["x"], "objective =", best["f"])
    figures = make_figures()
    if args.save_dir is not None:
        args.save_dir.mkdir(parents=True, exist_ok=True)
        for name, fig in figures.items():
            fig.savefig(args.save_dir / (name + ".png"), dpi=160)
        print("Saved", len(figures), "figures to", args.save_dir)
    import matplotlib.pyplot as plt
    if args.no_show:
        plt.close("all")
    else:
        plt.show()


if __name__ == "__main__":
    main()
