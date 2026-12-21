"""MATH-224 Quadratic optimization, exact line search, and Newton.

Examples adapted from Xinyu Chen’s optimization and curve-fitting teaching materials.

Requirements: numpy, matplotlib.
Run: python quadratic-optimization.py
"""

import numpy as np
import matplotlib.pyplot as plt


def quadratic_value(x, A, b):
    """f(x)=0.5*x.T @ A @ x - b.T @ x (constant omitted)."""
    return 0.5 * x @ A @ x - b @ x


def quadratic_gradient(x, A, b):
    return A @ x - b


def quadratic_optimum(A, b):
    return np.linalg.solve(A, b)  # never form A^{-1} numerically


def solve_quadratic(A, b, x0, method="fixed", step_size=0.25, n_steps=40,
                    tolerance=1e-10):
    """Run fixed-step GD, exact-line-search steepest descent, or full Newton.

    Requires A to be symmetric positive definite. Each iteration records
    x, f(x), ||gradient||, and the step size used to reach the next point.
    """
    A, b, x0 = (np.asarray(v, dtype=float) for v in (A, b, x0))
    assert np.allclose(A, A.T), "A must be symmetric"
    assert np.linalg.eigvalsh(A).min() > 0, "A must be positive definite"
    assert method in ("fixed", "exact", "newton")

    x = x0.copy()
    history = []
    for k in range(n_steps + 1):
        g = quadratic_gradient(x, A, b)
        item = {"k": k, "x": x.copy(), "f": quadratic_value(x, A, b),
                "gradient_norm": np.linalg.norm(g), "step": None}
        history.append(item)
        if k == n_steps or item["gradient_norm"] < tolerance:
            break
        if method == "fixed":
            alpha = float(step_size)
            d = -alpha * g
        elif method == "exact":
            # The line-search minimizer along x-alpha*g is analytic for SPD A.
            alpha = float((g @ g) / (g @ A @ g))
            d = -alpha * g
        else:
            alpha = 1.0
            d = np.linalg.solve(A, -g)
        history[-1]["step"] = alpha
        x = x + d
        if not np.all(np.isfinite(x)) or np.linalg.norm(x) > 1e10:
            print("Warning: method diverged. Try a smaller fixed step.")
            break
    return history


def summarize_quad(A, b):
    eig = np.linalg.eigvalsh(A)
    print("A =\n", A)
    print("Eigenvalues(A):", eig)
    print("Condition number: %.3f" % (eig.max() / eig.min()))
    print("Unique minimizer:", quadratic_optimum(A, b))
    print("For fixed-step GD, choose 0 < alpha < %.6f" % (2 / eig.max()))


def plot_quadratic_paths(A, b, paths, figure_title):
    xstar = quadratic_optimum(A, b)
    fstar = quadratic_value(xstar, A, b)
    # The ellipses are level curves because f(x)-f(xstar) = 0.5*(x-xstar)^T A (x-xstar).
    all_pts = np.vstack([np.vstack([row["x"] for row in h]) for h in paths.values()])
    all_pts = np.vstack([all_pts, xstar])
    d = np.max(np.abs(all_pts - xstar), axis=0) + 0.65
    xlim = (xstar[0] - max(1.5, d[0]), xstar[0] + max(1.5, d[0]))
    ylim = (xstar[1] - max(1.5, d[1]), xstar[1] + max(1.5, d[1]))
    xg = np.linspace(*xlim, 250)
    yg = np.linspace(*ylim, 250)
    X1, X2 = np.meshgrid(xg, yg)
    DX, DY = X1 - xstar[0], X2 - xstar[1]
    levels = 0.5 * (A[0, 0] * DX**2 + 2*A[0, 1]*DX*DY + A[1, 1]*DY**2)

    fig, axes = plt.subplots(1, 2, figsize=(12, 4.9))
    chosen = [0.05, 0.15, 0.35, 0.75, 1.5, 3, 6, 12, 24]
    axes[0].contour(X1, X2, levels, levels=chosen, linewidths=0.8)
    for name, h in paths.items():
        p = np.vstack([row["x"] for row in h])
        axes[0].plot(p[:, 0], p[:, 1], "-o", label=name, markersize=3.5)
        f_gap = [max(1e-15, row["f"]-fstar) for row in h]
        axes[1].semilogy(range(len(f_gap)), f_gap, "-o", label=name, markersize=3.2)
    axes[0].scatter(*xstar, marker="*", s=140, zorder=10, label="Exact optimum")
    axes[0].set(xlabel=r"$x_1$", ylabel=r"$x_2$", title="Contours and optimization paths")
    axes[0].set_aspect("equal", adjustable="box")
    axes[0].legend(fontsize=8)
    axes[1].set(xlabel="Iteration", ylabel=r"$f(x_k)-f(x^*)$ (log scale)", title="Convergence to optimal objective")
    axes[1].legend(fontsize=8)
    axes[1].grid(alpha=0.25)
    fig.suptitle(figure_title)
    fig.tight_layout()
    return fig


def demonstrate_source_matrix():
    """Reproduce w13.pdf 2x2 numerical example on slides 15-16, 25-27, 41-42."""
    A = np.array([[4.0, 1.0], [1.0, 3.0]])
    b = np.array([1.0, 2.0])
    x0 = np.zeros(2)
    summarize_quad(A, b)
    print("Exact optimum should be [1/11, 7/11] =", np.array([1/11, 7/11]))
    paths = {
        "Fixed-step GD (alpha=1/4)": solve_quadratic(A, b, x0, "fixed", 0.25, 35),
        "Steepest descent + exact step": solve_quadratic(A, b, x0, "exact", n_steps=35),
        "Newton": solve_quadratic(A, b, x0, "newton", n_steps=35),
    }
    for name, path in paths.items():
        print("\n", name)
        for entry in path[:4]:
            print("k=%2d, x=%s, ||grad||=%.6g, alpha=%s" %
                  (entry["k"], np.round(entry["x"], 7), entry["gradient_norm"], entry["step"]))
    h = paths["Steepest descent + exact step"]
    g0 = quadratic_gradient(h[0]["x"], A, b)
    g1 = quadratic_gradient(h[1]["x"], A, b)
    print("\nExact line-search property, g0^T g1 =", float(g0 @ g1))
    return plot_quadratic_paths(A, b, paths, "w13 handout: quadratic optimization")


def demonstrate_conditioning():
    """An elongated objective illustrates zig-zagging and why step size matters."""
    A = np.array([[10.0, 9.0], [9.0, 10.0]])
    b = np.array([1.0, 2.0])
    x0 = np.array([-1.0, -1.0])
    summarize_quad(A, b)
    paths = {
        "Fixed-step GD (alpha=0.08)": solve_quadratic(A, b, x0, "fixed", 0.08, 70),
        "Exact line search": solve_quadratic(A, b, x0, "exact", n_steps=70),
        "Newton": solve_quadratic(A, b, x0, "newton", n_steps=70),
    }
    return plot_quadratic_paths(A, b, paths, "Ill-conditioning: elongated contours")


# -----------------------------------------------------------------------------
# Curve-fitting data from w14.pdf, page 9 (includes x=1.4 in the supplied code).
# -----------------------------------------------------------------------------
X_REG = np.array([3.2, 1.9, 2.4, 3.7, 3.3, 0.5, 2.4, 1.3, 1.4, 1.9])
Y_REG = np.array([2.6, 2.0, 2.2, 2.8, 2.6, 1.2, 2.3, 1.6, 1.6, 1.8])


def demonstrate_regression():
    Z = np.column_stack([X_REG, np.ones_like(X_REG)])  # beta=(slope, intercept)
    n = len(Y_REG)
    # F(beta) = (1/(2n))*||Z beta-y||^2 = 0.5 beta.T A beta - b.T beta + const.
    A = (Z.T @ Z) / n
    b = (Z.T @ Y_REG) / n
    beta_reference = np.linalg.lstsq(Z, Y_REG, rcond=None)[0]
    print("\nLinear regression source data; (slope, intercept)")
    print("Reference least-squares fit:", beta_reference)
    print("A=Z.T@Z/n, b=Z.T@y/n")
    summarize_quad(A, b)
    methods = {
        "Fixed-step GD": solve_quadratic(A, b, [0, 0], "fixed", 0.15, 250),
        "Exact line search": solve_quadratic(A, b, [0, 0], "exact", n_steps=250),
        "Newton": solve_quadratic(A, b, [0, 0], "newton", n_steps=250),
    }
    for name, path in methods.items():
        print("%s: k=%d, coefficients=%s" %
              (name, len(path)-1, np.round(path[-1]["x"], 6)))

    fig, axes = plt.subplots(1, 2, figsize=(12, 4.6))
    axes[0].scatter(X_REG, Y_REG, color="black", label="Observed data")
    grid = np.linspace(0.3, 4, 150)
    for name, path in methods.items():
        beta = path[-1]["x"]
        axes[0].plot(grid, beta[0]*grid+beta[1], label=name)
    axes[0].set(xlabel="Predictor x", ylabel="Response y", title="Least-squares fitted line")
    axes[0].legend(fontsize=8)
    for name, path in methods.items():
        # true least squares loss, including constant, to display positive values
        loss = [0.5*np.mean((Z@row["x"]-Y_REG)**2) for row in path]
        axes[1].plot(loss, label=name)
    axes[1].set(xlabel="Iteration", ylabel="Mean squared loss / 2", title="Regression convergence")
    axes[1].legend(fontsize=8)
    axes[1].grid(alpha=0.2)
    fig.tight_layout()
    return fig


if __name__ == "__main__":
    demonstrate_source_matrix()
    demonstrate_conditioning()
    demonstrate_regression()
    plt.show()
