"""MATH-224: Subgradients, proximal GD, and SGD.

Run: python beyond-smooth-optimization.py
Save plots without opening windows:
    python beyond-smooth-optimization.py --no-show --save-dir proximal_figures

Requirements: numpy, matplotlib. All losses below use a MEAN over observations.
The deterministic data and sampling generator match the HTML demonstrations.
"""
from pathlib import Path
import argparse
import numpy as np


def soft_threshold(v, threshold):
    """Elementwise proximal map of threshold * ||.||_1, threshold >= 0."""
    if threshold < 0:
        raise ValueError("The threshold must be nonnegative.")
    v = np.asarray(v, dtype=float)
    return np.sign(v) * np.maximum(np.abs(v) - threshold, 0.0)


def subgradient_absolute(x0=1.0, alpha0=0.3, steps=50, diminishing=False):
    """Minimize |x| using sign(x); choose the valid subgradient 0 at x=0.

    A fixed step generally oscillates near zero. The decreasing schedule is
    alpha_k = alpha0/(k+1). Stop when zero is reached exactly.
    """
    x = float(x0)
    history = [x]
    for k in range(steps):
        if x == 0.0:
            break
        alpha = alpha0 / (k + 1) if diminishing else alpha0
        x = x - alpha * np.sign(x)
        history.append(x)
    return np.asarray(history)


def lasso_data():
    """Small centered data; neither an intercept nor a constant is penalized.

    Both feature columns have mean zero and the same mean squared size, 1.5.
    X.T @ X/n = [[1.5, 1.0], [1.0, 1.5]], so L=2.5.
    """
    X = np.array([[-2., -1.], [-1., -2.], [-1., 0.], [0., -1.],
                  [0., 1.], [1., 0.], [1., 2.], [2., 1.]])
    noise = np.array([.1, -.2, .2, -.1, .1, -.2, .2, -.1])
    y = X @ np.array([1.6, .2]) + noise
    return X, y


def lasso_objective(beta, X, y, lam):
    r = X @ beta - y
    return 0.5 * np.mean(r * r) + lam * np.abs(beta).sum()


def lasso_gradient(beta, X, y):
    """Gradient of the SMOOTH mean squared-error term only."""
    return X.T @ (X @ beta - y) / y.size


def lasso_kkt_residual(beta, X, y, lam):
    """Infinity-norm violation of 0 in gradient f + lam * partial ||beta||_1.

    At a nonzero coordinate: gradient_j + lam*sign(beta_j) must vanish.
    At a zero coordinate: |gradient_j| <= lam must hold.
    """
    grad = lasso_gradient(beta, X, y)
    nonzero = np.abs(beta) > 1e-10
    residual = np.maximum(np.abs(grad) - lam, 0.0)
    residual[nonzero] = np.abs(grad[nonzero] + lam * np.sign(beta[nonzero]))
    return float(np.max(residual))


def proximal_gradient(X, y, lam=0.35, beta0=None, alpha=None,
                      tol=1e-9, max_iter=2000):
    """LASSO by gradient-then-threshold steps; all slopes are penalized.

    Require 0 < alpha <= 1/L, L=lambda_max(X.T @ X/n), for the monotone
    objective argument taught in class. Stop using the proximal-gradient
    mapping, NOT the gradient of the smooth loss by itself.
    """
    X, y = np.asarray(X, dtype=float), np.asarray(y, dtype=float)
    if X.ndim != 2 or y.ndim != 1 or X.shape[0] != y.size:
        raise ValueError("X must be n by p and y must be a one-dimensional n-vector.")
    if y.size == 0 or lam < 0 or max_iter < 1:
        raise ValueError("Need nonempty data, lam >= 0, and max_iter >= 1.")
    L = float(np.linalg.eigvalsh(X.T @ X / y.size)[-1])
    if L <= 0:
        raise ValueError("This teaching implementation assumes a nonzero design matrix.")
    alpha = 1.0 / L if alpha is None else float(alpha)
    if not (0 < alpha <= (1.0 / L) * (1 + 1e-12)):
        raise ValueError("Use 0 < alpha <= 1/L for this implementation.")
    beta = np.zeros(X.shape[1]) if beta0 is None else np.asarray(beta0, float).copy()
    if beta.shape != (X.shape[1],):
        raise ValueError("beta0 must have p entries.")
    coefficients = [beta.copy()]
    losses = [lasso_objective(beta, X, y, lam)]
    status = "iteration limit reached"
    for _ in range(max_iter):
        new_beta = soft_threshold(beta - alpha * lasso_gradient(beta, X, y), alpha * lam)
        mapping_norm = float(np.linalg.norm((beta - new_beta) / alpha))
        if mapping_norm <= tol:
            status = "proximal-gradient mapping tolerance reached"
            break
        beta = new_beta
        coefficients.append(beta.copy())
        losses.append(lasso_objective(beta, X, y, lam))
    next_beta = soft_threshold(beta - alpha * lasso_gradient(beta, X, y), alpha * lam)
    mapping_norm = float(np.linalg.norm((beta - next_beta) / alpha))
    return {"beta": beta, "coefficients": np.array(coefficients),
            "losses": np.array(losses), "alpha": alpha, "L": L,
            "mapping_norm": mapping_norm,
            "kkt_residual": lasso_kkt_residual(beta, X, y, lam),
            "status": status, "iterations": len(losses) - 1}


class TeachingRNG:
    """Small deterministic generator used only to match the offline HTML demo.

    For ordinary statistical work prefer numpy.random.default_rng(seed).
    This generator is not intended for cryptography or simulation research.
    """
    def __init__(self, seed):
        self.state = int(seed) & 0xffffffff

    def index(self, n):
        self.state = (1664525 * self.state + 1013904223) & 0xffffffff
        return int((self.state / 2**32) * n)


def regression_data():
    t = np.linspace(-2.0, 2.0, 48)
    X = np.column_stack([np.ones(t.size), t])
    y = 0.7 + 1.4 * t + 0.5 * np.sin(4 * t) + 0.25 * np.cos(7 * t)
    return X, y


def mean_loss(beta, X, y):
    r = X @ beta - y
    return float(0.5 * np.mean(r * r))


def stochastic_fit(X, y, batch_size=1, alpha0=0.08, work_epochs=40,
                   seed=22410, diminishing=False):
    """Compare methods using equal observation-gradient evaluation budgets.

    For b<n, draw b indices independently and uniformly WITH replacement at
    every update. Their average gradient is unbiased conditional on beta.
    For b=n, compute the exact full gradient (do not draw n random indices).
    One 'work epoch' uses n observation-gradient evaluations; it need not
    visit every observation. Require b divides n for a transparent budget.
    The optional schedule alpha_e=alpha0/(1+0.1*e) is constant within each
    work epoch and decreases as e grows. Diagnostic full-loss evaluations
    are not included in the reported TRAINING gradient budget.
    """
    X, y = np.asarray(X, dtype=float), np.asarray(y, dtype=float)
    if X.ndim != 2 or y.ndim != 1 or X.shape[0] != y.size:
        raise ValueError("Use an n by p X and a one-dimensional y.")
    n = y.size
    if not (1 <= batch_size <= n) or n % batch_size:
        raise ValueError("For this comparison, batch_size must divide n.")
    if alpha0 <= 0 or work_epochs < 0:
        raise ValueError("Need alpha0 > 0 and work_epochs >= 0.")
    rng = TeachingRNG(seed)
    beta = np.zeros(X.shape[1])
    coefficients, losses = [beta.copy()], [mean_loss(beta, X, y)]
    status = "fixed training budget completed"
    updates = 0
    for epoch in range(work_epochs):
        alpha = alpha0 / (1 + 0.1 * epoch) if diminishing else alpha0
        for _ in range(n // batch_size):
            if batch_size == n:
                grad = X.T @ (X @ beta - y) / n
            else:
                idx = np.array([rng.index(n) for _ in range(batch_size)])
                Xb, yb = X[idx], y[idx]
                grad = Xb.T @ (Xb @ beta - yb) / batch_size
            beta -= alpha * grad
            updates += 1
            if not np.all(np.isfinite(beta)) or np.linalg.norm(beta) > 1e8:
                status = "stopped: numerical divergence"
                break
        coefficients.append(beta.copy())
        losses.append(mean_loss(beta, X, y))
        if status != "fixed training budget completed":
            break
    return {"beta": beta, "coefficients": np.array(coefficients),
            "losses": np.array(losses), "updates": updates,
            "gradient_evaluations": updates * batch_size, "status": status}


def run_examples(save_dir=None, no_show=False):
    import matplotlib
    if no_show:
        matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    np.set_printoptions(precision=6, suppress=True)
    print("Soft threshold, v=(3,-0.4,1), threshold=0.6:",
          soft_threshold([3, -0.4, 1], 0.6))
    fixed = subgradient_absolute(diminishing=False)
    decreasing = subgradient_absolute(diminishing=True)
    fig1, ax = plt.subplots(figsize=(8, 4.5))
    ax.plot(np.abs(fixed), label="constant step 0.3")
    ax.plot(np.abs(decreasing), label="step 0.3/(k+1)")
    ax.set(xlabel="Update k", ylabel="Objective |x_k|", title="Subgradient values need not decrease every step")
    ax.legend(); ax.grid(alpha=.25); fig1.tight_layout()

    X, y = lasso_data()
    print("\nLASSO data: mean X =", X.mean(axis=0), "; mean y =", y.mean())
    print("Hessian X.T@X/n =\n", X.T @ X / y.size)
    print("OLS reference =", np.linalg.lstsq(X, y, rcond=None)[0])
    first = soft_threshold(X.T @ y / y.size / 2.5, .35 / 2.5)
    print("First prox-GD step, lambda=0.35, alpha=0.4 =", first)
    lasso = proximal_gradient(X, y, lam=.35)
    print("LASSO beta =", lasso["beta"], "; iterations =", lasso["iterations"])
    print("Mapping norm =", lasso["mapping_norm"], "; KKT residual =", lasso["kkt_residual"])
    print("Status:", lasso["status"])
    fig2, axes = plt.subplots(1, 2, figsize=(10, 4.5))
    axes[0].plot(lasso["coefficients"][:, 0], label="beta_1")
    axes[0].plot(lasso["coefficients"][:, 1], label="beta_2")
    axes[0].axhline(0, color="black", lw=.7)
    axes[0].set(xlabel="Update k", ylabel="Coefficient", title="Proximal GD: lambda=0.35")
    axes[0].legend()
    axes[1].plot(lasso["losses"])
    axes[1].set(xlabel="Update k", ylabel="Complete penalized objective F", title="Smooth loss plus L1 penalty")
    for ax in axes: ax.grid(alpha=.25)
    fig2.tight_layout()

    penalties = np.linspace(0, 3.0, 101)
    path = np.array([proximal_gradient(X, y, lam=z)["beta"] for z in penalties])
    fig3, ax = plt.subplots(figsize=(8, 4.5))
    ax.plot(penalties, path[:, 0], label="beta_1")
    ax.plot(penalties, path[:, 1], label="beta_2")
    ax.set(xlabel="Penalty lambda", ylabel="Converged coefficient", title="LASSO coefficient path")
    ax.legend(); ax.grid(alpha=.25); fig3.tight_layout()

    X, y = regression_data()
    reference = np.linalg.lstsq(X, y, rcond=None)[0]
    print("\nRegression least-squares reference =", reference)
    print("Minimum mean loss =", mean_loss(reference, X, y))
    fig4, axes = plt.subplots(1, 2, figsize=(10, 4.5))
    for batch, label, color in [(48, "Full batch", "#1855a6"), (1, "SGD", "#d46912"),
                                (8, "Mini-batch (8)", "#7651b6")]:
        fit = stochastic_fit(X, y, batch_size=batch)
        print(label, ": beta =", fit["beta"], "; loss =", fit["losses"][-1],
              "; updates =", fit["updates"], "; observation-gradients =", fit["gradient_evaluations"])
        axes[0].plot(fit["losses"], label=label, color=color)
        axes[1].plot(fit["coefficients"][:, 1], label=label, color=color)
    axes[0].axhline(mean_loss(reference, X, y), color="black", ls="--", label="LS minimum")
    axes[1].axhline(reference[1], color="black", ls="--", label="LS slope")
    axes[0].set(xlabel="Work epoch (48 observation-gradients)", ylabel="Full mean loss", title="Equal training-gradient budgets")
    axes[1].set(xlabel="Work epoch", ylabel="Slope beta_1", title="Constant step alpha=0.08")
    for ax in axes: ax.legend(); ax.grid(alpha=.25)
    fig4.tight_layout()

    if save_dir is not None:
        folder = Path(save_dir); folder.mkdir(parents=True, exist_ok=True)
        for name, fig in [("subgradient_steps", fig1), ("lasso_iterations", fig2),
                          ("lasso_path", fig3), ("stochastic_comparison", fig4)]:
            fig.savefig(folder / f"lecture10_{name}.png", dpi=160)
    if no_show:
        plt.close("all")
    else:
        plt.show()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--save-dir", default=None, help="Optional directory for PNG plots")
    parser.add_argument("--no-show", action="store_true", help="Do not open plot windows")
    args = parser.parse_args()
    run_examples(save_dir=args.save_dir, no_show=args.no_show)
