"""MATH-224 Lecture 10: Stochastic Gradient Descent / Ascent (Python companion)."""
import math
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt

def simulate_logistic(seed=10, n=1200, p=5):
    rng = np.random.default_rng(seed)
    X = np.column_stack([np.ones(n), rng.normal(size=(n, p-1))])
    beta_true = np.array([0.25, 1.1, -1.0, 0.8, 0.5], dtype=float)
    eta = X @ beta_true
    prob = 1.0 / (1.0 + np.exp(-eta))
    y = rng.binomial(1, prob)
    return X, y, beta_true

def avg_loglik(beta, X, y):
    z = X @ beta
    return float(np.mean(y * z - np.logaddexp(0.0, z)))

def full_gradient(beta, X, y):
    p = 1.0 / (1.0 + np.exp(-(X @ beta)))
    return (X.T @ (y - p)) / X.shape[0]

def stochastic_gradient_ascent(X, y, batch_size, t=0.5, max_iter=500, adapt=False, seed=1234):
    rng = np.random.default_rng(seed)
    n, p = X.shape
    beta = np.zeros(p)
    running_mean = np.zeros(p)
    grad_norm, loglik, distance = [], [], []
    beta_star = np.zeros(p)
    for _ in range(2500):
        beta_star = beta_star + 0.15 * full_gradient(beta_star, X, y)
    permutation = rng.permutation(n)
    cursor = 0
    for k in range(1, max_iter + 1):
        if cursor + batch_size > n:
            permutation = rng.permutation(n); cursor = 0
        idx = permutation[cursor:cursor + batch_size]; cursor += batch_size
        tk = t / math.sqrt(k) if adapt else t
        Xb = X[idx]; yb = y[idx]
        g = full_gradient(beta, Xb, yb)
        beta = beta + tk * g
        if batch_size == n:
            est = beta
        else:
            running_mean += (beta - running_mean) / k
            est = running_mean
        grad_norm.append(np.linalg.norm(full_gradient(est, X, y)))
        loglik.append(avg_loglik(est, X, y))
        distance.append(np.linalg.norm(est - beta_star))
    return {'est': est, 'grad_norm': np.array(grad_norm), 'loglik': np.array(loglik), 'distance': np.array(distance), 'beta_star': beta_star}

def make_plots(results, title_prefix, output_dir):
    output_dir.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(7, 4.5))
    for name, res in results.items(): ax.plot(res['grad_norm'], label=name)
    ax.set_title(title_prefix + ' — full gradient norm'); ax.set_xlabel('Iteration'); ax.set_ylabel(r'$\|\nabla \ell(\hat{\beta}_k)\|_2$'); ax.legend(); fig.tight_layout(); fig.savefig(output_dir / (title_prefix.replace(' ', '_').lower() + '_gradnorm.png'), dpi=180); plt.close(fig)
    fig, ax = plt.subplots(figsize=(7, 4.5))
    for name, res in results.items(): ax.plot(res['distance'], label=name)
    ax.set_title(title_prefix + ' — distance to numerical MLE'); ax.set_xlabel('Iteration'); ax.set_ylabel(r'$\|\hat{\beta}_k-\beta^*\|_2$'); ax.legend(); fig.tight_layout(); fig.savefig(output_dir / (title_prefix.replace(' ', '_').lower() + '_distance.png'), dpi=180); plt.close(fig)

if __name__ == '__main__':
    X, y, beta_true = simulate_logistic()
    experiments=[('tuned_fixed',0.6,False,500),('large_fixed',1.6,False,1000),('decreasing',1.3,True,1000)]
    for exp_name, t, adapt, max_iter in experiments:
        results={'GA': stochastic_gradient_ascent(X, y, batch_size=X.shape[0], t=t, max_iter=max_iter, adapt=adapt, seed=100), 'SGA': stochastic_gradient_ascent(X, y, batch_size=1, t=t, max_iter=max_iter, adapt=adapt, seed=101), 'MB-SGA-10': stochastic_gradient_ascent(X, y, batch_size=10, t=t, max_iter=max_iter, adapt=adapt, seed=102), 'MB-SGA-100': stochastic_gradient_ascent(X, y, batch_size=100, t=t, max_iter=max_iter, adapt=adapt, seed=103)}
        make_plots(results, exp_name, Path('lecture10_output'))
        print(f'Finished {exp_name}')
