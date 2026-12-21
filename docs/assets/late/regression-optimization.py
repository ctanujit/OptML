"""MATH-224: Regression Models as Optimization Problems.

Linear (Gaussian), logistic (Bernoulli), and Poisson regression, fitted using
full-batch gradient descent and damped Newton's method.

Requirements: numpy, scipy, matplotlib.

All numerical methods optimize a *mean* negative log-likelihood, up to terms
constant in beta. This scaling leaves the MLE unchanged. An intercept is the
first column of the design matrix; the Python and browser examples use the
same fixed synthetic datasets and the same model conventions.

No Fisher information, confidence intervals, hypothesis tests, or other
uncovered inference material is required.
"""

import numpy as np
import matplotlib.pyplot as plt
from scipy.special import expit

SEED = 2248


def make_data():
    """Return a small, reproducible dataset for each model."""
    rng = np.random.default_rng(SEED)
    x_linear = np.linspace(-2.25, 2.25, 18)
    y_linear = 0.9 + 1.55*x_linear + rng.normal(0, 0.65, x_linear.size)

    x_logistic = np.linspace(-3, 3, 32)
    prob = expit(-0.25 + 1.12*x_logistic)
    y_logistic = rng.binomial(1, prob).astype(float)

    x_poisson = np.linspace(-1.65, 1.65, 28)
    rate = np.exp(0.42 + 0.70*x_poisson)
    y_poisson = rng.poisson(rate).astype(float)
    return {
        "linear": (x_linear, y_linear),
        "logistic": (x_logistic, y_logistic),
        "poisson": (x_poisson, y_poisson),
    }


def with_intercept(x):
    """Build the n-by-2 design matrix: [1, x]."""
    x = np.asarray(x, dtype=float).reshape(-1)
    return np.column_stack([np.ones(x.size), x])


def objective_gradient_hessian(model, beta, X, y):
    """Return f(beta), grad f(beta), Hessian f(beta).

    f is mean negative log-likelihood *without beta-independent terms*.
    For 'linear' Gaussian regression we set the noise variance to 1;
    the resulting coefficient MLE is ordinary least squares.
    """
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float).reshape(-1)
    beta = np.asarray(beta, dtype=float).reshape(-1)
    assert X.ndim == 2 and len(y) == len(X) and len(beta) == X.shape[1]

    n = y.size
    eta = X @ beta
    if model == "linear":
        error = eta - y
        f = 0.5 * np.mean(error**2)
        grad = X.T @ error / n
        H = X.T @ X / n
    elif model == "logistic":
        p = expit(eta)
        f = np.mean(np.logaddexp(0.0, eta) - y*eta)
        grad = X.T @ (p - y) / n
        weights = p*(1.0-p)
        H = X.T @ (weights[:, None] * X) / n
    elif model == "poisson":
        # Do not allow exponential overflow during an exploratory update.
        if np.max(eta) > 40:
            return np.inf, np.full_like(beta, np.nan), np.full((len(beta),len(beta)), np.nan)
        mu = np.exp(eta)
        f = np.mean(mu - y*eta)
        grad = X.T @ (mu - y) / n
        H = X.T @ (mu[:, None] * X) / n
    else:
        raise ValueError("model must be linear, logistic, or poisson")
    return float(f), grad, H


def fit(model, X, y, method="newton", beta0=None, step_size=1.0,
        max_iter=3000, tol=1e-9, backtracking=True):
    """Fit by gradient descent or Newton with optional step halving.

    Newton solves H*d = grad instead of explicitly forming H^{-1}.
    With backtracking, an update must decrease the mean objective.
    """
    beta = np.zeros(X.shape[1]) if beta0 is None else np.array(beta0, dtype=float)
    path = [beta.copy()]
    history = []
    status = "maximum iterations reached"
    for _ in range(max_iter):
        f, grad, H = objective_gradient_hessian(model, beta, X, y)
        history.append(f)
        if not np.isfinite(f) or not np.all(np.isfinite(grad)):
            status = "non-finite objective/gradient"
            break
        if np.linalg.norm(grad) < tol:
            status = "gradient tolerance reached"
            break
        if method == "gd":
            direction = -grad
        elif method == "newton":
            try:
                direction = -np.linalg.solve(H, grad)
            except np.linalg.LinAlgError:
                status = "singular Hessian"
                break
        else:
            raise ValueError("method must be 'gd' or 'newton'")

        t = float(step_size)
        candidate = beta + t*direction
        if backtracking:
            accepted = False
            for _ in range(45):
                newf, _, _ = objective_gradient_hessian(model, candidate, X, y)
                if np.isfinite(newf) and newf <= f + 1e-12:
                    accepted = True
                    break
                t *= 0.5
                candidate = beta + t*direction
            if not accepted:
                status = "backtracking could not find an improving step"
                break
        else:
            newf, _, _ = objective_gradient_hessian(model, candidate, X, y)
            if not np.isfinite(newf):
                status = "non-finite trial step"
                break

        if np.linalg.norm(candidate-beta) < tol*(1 + np.linalg.norm(beta)):
            beta = candidate
            path.append(beta.copy())
            history.append(objective_gradient_hessian(model, beta, X, y)[0])
            status = "small parameter step"
            break
        beta = candidate
        path.append(beta.copy())
    else:
        history.append(objective_gradient_hessian(model, beta, X, y)[0])
    return np.asarray(beta), np.asarray(history), np.asarray(path), status


def plot_fit(model, x, y, beta):
    xgrid = np.linspace(x.min()-0.3, x.max()+0.3, 400)
    eta = beta[0] + beta[1]*xgrid
    if model == "linear":
        fitted = eta
        ylabel = "Continuous response"
    elif model == "logistic":
        fitted = expit(eta)
        ylabel = "Probability / binary response"
    else:
        fitted = np.exp(eta)
        ylabel = "Expected count / observed count"
    plt.figure(figsize=(7,4.3))
    plt.scatter(x, y, label="Observed data", s=35)
    plt.plot(xgrid, fitted, label="Fitted model", linewidth=2)
    plt.title(model.title() + " regression: fitted relationship")
    plt.xlabel("Predictor x")
    plt.ylabel(ylabel)
    plt.legend()
    plt.tight_layout()


def plot_loss(model, gd_hist, newton_hist):
    plt.figure(figsize=(7,4.3))
    plt.plot(gd_hist, label="Gradient descent")
    plt.plot(newton_hist, label="Newton-Raphson")
    plt.xlabel("Iteration")
    plt.ylabel("Mean negative log-likelihood (up to constant)")
    plt.title(model.title() + ": objective by iteration")
    plt.legend()
    plt.tight_layout()


def main():
    for model, (x,y) in make_data().items():
        X = with_intercept(x)
        gd_steps = {"linear":0.55, "logistic":1.0, "poisson":0.35}
        beta_gd, gd_hist, _, gd_status = fit(
            model, X, y, "gd", step_size=gd_steps[model], max_iter=3000, tol=1e-8)
        beta_newton, nr_hist, _, nr_status = fit(
            model, X, y, "newton", step_size=1.0, max_iter=35, tol=1e-10)
        print(f"\n{model.upper()} (n={len(y)})")
        print("  GD beta:     ", np.round(beta_gd, 6), "steps:", len(gd_hist)-1, gd_status)
        print("  Newton beta: ", np.round(beta_newton, 6), "steps:", len(nr_hist)-1, nr_status)
        print("  ||GD-NR||:   ", np.linalg.norm(beta_gd - beta_newton))
        if model == "linear":
            beta_ols = np.linalg.lstsq(X, y, rcond=None)[0]
            print("  OLS beta:    ", np.round(beta_ols, 6))
            assert np.allclose(beta_newton, beta_ols, atol=1e-8)
            print("  Residual sum of squares:", np.sum((y-X@beta_ols)**2))
        assert np.allclose(beta_gd, beta_newton, atol=1e-4), (model, beta_gd, beta_newton)
        plot_fit(model, x, y, beta_newton)
        plot_loss(model, gd_hist, nr_hist)
    plt.show()


if __name__ == "__main__":
    main()
