"""MATH-224: the MM algorithm (Python companion).

Two worked examples:
  1. Unit-scale Cauchy location: minorize a log-likelihood, then maximize.
  2. Bridge regression: majorize a penalty, then minimize a quadratic.

Run:
    python mm-algorithm.py --no-show --output-dir mm_output
Requirements: NumPy and Matplotlib. No external datasets are needed.

The bridge experiment preserves the R handout's structure: n=100, p=5
(including an intercept), seed 1, three zero true coefficients, lambda=10,
and a ridge warm start. NumPy seed 1 does NOT reproduce R's random sequence.
The displayed objective requires X.T@X + lambda*D, not lambda*D/2.
We use an explicitly epsilon-smoothed bridge objective to avoid singular
weights at zero. At alpha=1 this is an approximation to LASSO, not exact LASSO;
at alpha=2 it is exactly ridge. The source penalizes the intercept; the
penalize_intercept=False option provides the usual practical alternative.
"""
from pathlib import Path
import argparse
import csv
import json
import numpy as np


def cauchy_loglik(mu, x):
    """Log-likelihood for independent Cauchy(mu, scale=1) observations."""
    x = np.asarray(x, dtype=float)
    r = x - float(mu)
    return float(-x.size * np.log(np.pi) - np.log1p(r * r).sum())


def cauchy_score(mu, x):
    r = np.asarray(x, dtype=float) - float(mu)
    return float(2.0 * np.sum(r / (1.0 + r * r)))


def cauchy_hessian(mu, x):
    r = np.asarray(x, dtype=float) - float(mu)
    return float(2.0 * np.sum((r * r - 1.0) / (1.0 + r * r) ** 2))


def cauchy_minorizing_function(mu, anchor, x, kappa=1.0):
    """Global lower bound, touching the log-likelihood at anchor.

    ell''(mu) >= -2*n. Taking kappa >= 1 makes -2*kappa*n a valid
    (possibly looser) curvature bound. Its maximizing step is explicit.
    """
    if kappa < 1:
        raise ValueError("Use kappa >= 1 for the proved global lower bound.")
    d = np.asarray(mu, dtype=float) - anchor
    return cauchy_loglik(anchor, x) + cauchy_score(anchor, x) * d - kappa * len(x) * d * d


def classify_cauchy(mu, x, score_tol=1e-7, curvature_tol=1e-7):
    """Give a numerical local classification using the stated score_tol.

    A small finite score is approximate stationarity, not a proof of an exact
    stationary point. Negative curvature supports a local-maximizer diagnosis,
    without certifying global optimality.
    """
    score, curvature = cauchy_score(mu, x), cauchy_hessian(mu, x)
    if not np.isfinite(score) or not np.isfinite(curvature):
        return "nonfinite derivatives; classification unavailable"
    if abs(score) > score_tol:
        return "score exceeds the numerical classification tolerance"
    if curvature < -curvature_tol:
        return "approximately stationary; curvature consistent with a local maximum"
    if curvature > curvature_tol:
        return "approximately stationary; curvature consistent with a local minimum"
    return "approximately stationary; second-derivative test inconclusive"


def cauchy_mm(x, mu0=-2.0, kappa=1.0, tol=1e-8, max_iter=5000):
    """Minorize-maximize using mu_next = mu + score/(2*kappa*n).

    The stopping check concerns the SCORE. A small score does not by itself
    identify a maximum; the result includes a separate numerical classification
    using classification score tolerance max(tol, 1e-7).
    A tiny step is not used as a substitute for the score check.
    """
    x = np.asarray(x, dtype=float)
    if x.ndim != 1 or x.size == 0 or not np.all(np.isfinite(x)):
        raise ValueError("x must be a nonempty finite one-dimensional array.")
    if not np.isfinite(mu0) or kappa < 1 or tol <= 0 or max_iter < 0:
        raise ValueError("Need finite mu0, kappa >= 1, tol > 0, max_iter >= 0.")
    mu = float(mu0)
    locations = [mu]
    likelihoods = [cauchy_loglik(mu, x)]
    scores = [cauchy_score(mu, x)]
    steps, gains, lower_bound_gains = [], [], []
    status = "iteration limit reached"
    for _ in range(max_iter):
        score = cauchy_score(mu, x)
        if abs(score) <= tol:
            status = "score tolerance reached"
            break
        step = score / (2.0 * kappa * x.size)
        candidate = mu + step
        new_value = cauchy_loglik(candidate, x)
        allowance = 1e-11 * max(1.0, abs(likelihoods[-1]))
        if not np.isfinite(new_value) or new_value < likelihoods[-1] - allowance:
            status = "stopped: numerical ascent check failed"
            break
        steps.append(step)
        gains.append(new_value - likelihoods[-1])
        lower_bound_gains.append(float(cauchy_minorizing_function(candidate, mu, x, kappa) - likelihoods[-1]))
        mu = candidate
        locations.append(mu)
        likelihoods.append(new_value)
        scores.append(cauchy_score(mu, x))
    final_score = cauchy_score(mu, x)
    if abs(final_score) <= tol:
        status = "score tolerance reached"
    return {"mu": mu, "loglik": cauchy_loglik(mu, x), "score": final_score,
            "hessian": cauchy_hessian(mu, x), "iterations": len(locations) - 1,
            "status": status, "classification": classify_cauchy(mu, x, max(tol, 1e-7)),
            "locations": np.array(locations), "loglik_history": np.array(likelihoods),
            "score_history": np.array(scores), "steps": np.array(steps),
            "actual_gains": np.array(gains), "lower_bound_gains": np.array(lower_bound_gains),
            "monotone": bool(np.all(np.diff(likelihoods) >= -1e-9))}


def make_cauchy_presets():
    rng = np.random.default_rng(9)
    sample = 1.0 + rng.standard_cauchy(60)
    clusters = np.array([3.6, 3.8, 4.0, 4.3, 4.8])
    symmetric = np.concatenate([-clusters, clusters])
    return {
        "simulated": {"label": "Cauchy sample: n=60, location 1, seed 9", "x": sample,
                      "true_mu": 1.0, "start": -2.0},
        "contaminated": {"label": "Same sample plus fixed values -80, 95, 120",
                         "x": np.concatenate([sample, [-80.0, 95.0, 120.0]]),
                         "true_mu": 1.0, "start": -2.0},
        "two_cluster": {"label": "Exactly symmetric clusters: stationary trap at 0",
                        "x": symmetric, "true_mu": None, "start": 0.0}}


def make_bridge_data(seed=1, n=100, p=5):
    if p < 3:
        raise ValueError("This source-inspired simulation needs p >= 3.")
    rng = np.random.default_rng(seed)
    beta_true = np.concatenate([np.zeros(3), rng.normal(size=p - 3)])
    X = np.column_stack([np.ones(n), rng.normal(size=(n, p - 1))])
    y = X @ beta_true + rng.normal(size=n)
    return X, y, beta_true


def penalty_mask(p, penalize_intercept=True):
    mask = np.ones(p)
    if not penalize_intercept:
        mask[0] = 0.0
    return mask


def bridge_objective(beta, X, y, alpha=1.5, lam=10.0, eps=1e-3,
                     penalize_intercept=True):
    """Q_B,eps = RSS/2 + (lambda/alpha)*sum mask*((beta^2+eps^2)^(alpha/2)-eps^alpha)."""
    beta = np.asarray(beta, dtype=float)
    residual = X @ beta - y
    mask = penalty_mask(beta.size, penalize_intercept)
    penalty = np.sum(mask * ((beta * beta + eps * eps) ** (alpha / 2.0) - eps ** alpha))
    return float(0.5 * (residual @ residual) + (lam / alpha) * penalty)


def bridge_gradient(beta, X, y, alpha=1.5, lam=10.0, eps=1e-3,
                    penalize_intercept=True):
    mask = penalty_mask(len(beta), penalize_intercept)
    weights = mask * (beta * beta + eps * eps) ** (alpha / 2.0 - 1.0)
    return X.T @ (X @ beta - y) + lam * weights * beta


def bridge_majorizing_function(beta, anchor, X, y, alpha=1.5, lam=10.0, eps=1e-3,
                     penalize_intercept=True):
    """Quadratic majorizing function: keep RSS exact and upper-bound only the penalty."""
    beta, anchor = np.asarray(beta, float), np.asarray(anchor, float)
    mask = penalty_mask(beta.size, penalize_intercept)
    weights = mask * (anchor * anchor + eps * eps) ** (alpha / 2.0 - 1.0)
    old_penalty = (lam / alpha) * np.sum(mask * ((anchor * anchor + eps * eps) ** (alpha / 2.0) - eps ** alpha))
    residual = X @ beta - y
    return float(0.5 * residual @ residual + old_penalty
                 + 0.5 * lam * np.sum(weights * (beta * beta - anchor * anchor)))


def bridge_mm(X, y, alpha=1.5, lam=10.0, eps=1e-3, beta0=None,
              penalize_intercept=True, tol=1e-8, max_iter=5000):
    """Majorize-minimize by solving weighted ridge systems (no inverse).

    The exact update is solve(X.T@X + lambda*M_(k), X.T@y), with
    M_(k),ii = mask_i * (beta_i,(k)^2 + eps^2)^(alpha/2-1).
    Stop using the infinity norm of the FULL smoothed-objective gradient.
    The default initialization is ridge with the same lambda and penalty mask.
    """
    X, y = np.asarray(X, float), np.asarray(y, float)
    if X.ndim != 2 or y.ndim != 1 or X.shape[0] != y.size or y.size == 0:
        raise ValueError("Use an n by p design X and a one-dimensional response y.")
    if not np.all(np.isfinite(X)) or not np.all(np.isfinite(y)):
        raise ValueError("Data must be finite.")
    if not 1 <= alpha <= 2 or lam < 0 or eps <= 0 or tol <= 0 or max_iter < 0:
        raise ValueError("Need 1<=alpha<=2, lambda>=0, epsilon>0, tolerance>0.")
    p = X.shape[1]
    mask = penalty_mask(p, penalize_intercept)
    XtX, Xty = X.T @ X, X.T @ y
    if beta0 is None:
        beta = (np.linalg.solve(XtX + lam * np.diag(mask), Xty)
                if lam > 0 else np.linalg.lstsq(X, y, rcond=None)[0])
    else:
        beta = np.asarray(beta0, float).copy()
        if beta.shape != (p,) or not np.all(np.isfinite(beta)):
            raise ValueError("beta0 must be a finite p-vector.")
    args = (X, y, alpha, lam, eps, penalize_intercept)
    coefficients = [beta.copy()]
    objectives = [bridge_objective(beta, *args)]
    gradient_norms = [float(np.linalg.norm(bridge_gradient(beta, *args), ord=np.inf))]
    steps, upper_bound_decreases, linear_residuals = [], [], []
    status = "iteration limit reached"
    for _ in range(max_iter):
        if gradient_norms[-1] <= tol:
            status = "full-gradient tolerance reached"
            break
        weights = mask * (beta * beta + eps * eps) ** (alpha / 2.0 - 1.0)
        matrix = XtX + lam * np.diag(weights)
        candidate = np.linalg.solve(matrix, Xty)
        new_objective = bridge_objective(candidate, *args)
        bound = bridge_majorizing_function(candidate, beta, *args)
        allowance = 1e-10 * max(1.0, abs(objectives[-1]))
        if (not np.isfinite(new_objective) or new_objective > bound + allowance
                or bound > objectives[-1] + allowance):
            status = "stopped: numerical majorization check failed"
            break
        steps.append(float(np.linalg.norm(candidate - beta)))
        upper_bound_decreases.append(objectives[-1] - bound)
        linear_residuals.append(float(np.linalg.norm(matrix @ candidate - Xty, ord=np.inf)))
        beta = candidate
        coefficients.append(beta.copy())
        objectives.append(new_objective)
        gradient_norms.append(float(np.linalg.norm(bridge_gradient(beta, *args), ord=np.inf)))
    if gradient_norms[-1] <= tol:
        status = "full-gradient tolerance reached"
    return {"beta": beta, "objective": objectives[-1], "gradient_norm": gradient_norms[-1],
            "iterations": len(objectives) - 1, "status": status,
            "coefficients": np.array(coefficients), "objective_history": np.array(objectives),
            "gradient_history": np.array(gradient_norms), "step_norms": np.array(steps),
            "upper_bound_decreases": np.array(upper_bound_decreases),
            "linear_system_residuals": np.array(linear_residuals),
            "monotone": bool(np.all(np.diff(objectives) <= 1e-8)),
            "alpha": float(alpha), "lambda": float(lam), "epsilon": float(eps),
            "penalize_intercept": bool(penalize_intercept)}


def json_ready(value):
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, np.generic):
        return value.item()
    if isinstance(value, dict):
        return {k: json_ready(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_ready(v) for v in value]
    return value


def numerical_checks(presets, X, y, bridge_fits):
    """Independent checks of derivatives, bound direction, monotonicity, and ridge."""
    lines = []
    x = presets["simulated"]["x"]
    mu, h = 0.3, 1e-4
    finite_score = (cauchy_loglik(mu + h, x) - cauchy_loglik(mu - h, x)) / (2*h)
    finite_hess = (cauchy_score(mu + h, x) - cauchy_score(mu - h, x)) / (2*h)
    assert abs(finite_score - cauchy_score(mu, x)) < 1e-5
    assert abs(finite_hess - cauchy_hessian(mu, x)) < 1e-5
    locations = np.linspace(-12, 12, 601)
    for preset in presets.values():
        xx, anchor = preset["x"], preset["start"]
        actual = np.array([cauchy_loglik(v, xx) for v in locations])
        assert np.min(actual - cauchy_minorizing_function(locations, anchor, xx)) > -1e-8
        assert abs(cauchy_minorizing_function(anchor, anchor, xx) - cauchy_loglik(anchor, xx)) < 1e-12
        assert min(cauchy_hessian(v, xx) for v in locations) >= -2*len(xx) - 1e-9
        assert cauchy_mm(xx, anchor)["monotone"]
    trapped = cauchy_mm(presets["two_cluster"]["x"], 0)
    assert trapped["iterations"] == 0 and trapped["hessian"] > 0
    lines.append("PASS Cauchy score/Hessian finite differences, lower-bound/touching checks, ascent.")
    lines.append("PASS symmetric Cauchy start 0 stops immediately at a strict local minimum.")
    rng = np.random.default_rng(1209)
    for alpha, fit in bridge_fits.items():
        assert fit["gradient_norm"] < 1e-8 and fit["monotone"]
        anchor = fit["coefficients"][0]
        for _ in range(60):
            candidate = rng.normal(size=X.shape[1])
            assert bridge_majorizing_function(candidate, anchor, X, y, alpha=alpha) >= bridge_objective(candidate, X, y, alpha=alpha) - 1e-8
        assert abs(bridge_majorizing_function(anchor, anchor, X, y, alpha=alpha) - bridge_objective(anchor, X, y, alpha=alpha)) < 1e-9
        test_point = np.array([.05,-.12,.22,.31,-.48])
        finite_grad = np.zeros(X.shape[1])
        for j in range(X.shape[1]):
            direction = np.zeros(X.shape[1]); direction[j] = 1e-6
            finite_grad[j] = (bridge_objective(test_point+direction,X,y,alpha=alpha) - bridge_objective(test_point-direction,X,y,alpha=alpha)) / 2e-6
        assert np.max(np.abs(finite_grad - bridge_gradient(test_point,X,y,alpha=alpha))) < 1e-5
    ridge = np.linalg.solve(X.T @ X + 10*np.eye(X.shape[1]), X.T @ y)
    assert np.linalg.norm(bridge_fits[2.0]["beta"] - ridge) < 1e-12
    one_step = bridge_mm(X,y,alpha=2,beta0=np.zeros(X.shape[1]))
    assert one_step["iterations"] == 1 and np.linalg.norm(one_step["beta"]-ridge)<1e-12
    unpenalized = bridge_mm(X,y,alpha=1.5,penalize_intercept=False)
    assert unpenalized["gradient_norm"] < 1e-8 and unpenalized["monotone"]
    lines.append("PASS bridge gradient finite differences, touching/upper-bound checks, objective descent.")
    lines.append("PASS alpha=2 agrees with ridge; a zero start needs one MM solve, ridge warm start needs zero.")
    lines.append("PASS unpenalized-intercept option and full-gradient convergence check.")
    return lines


def export_tables(folder, presets, cauchy_runs, X, y, beta_true, bridge_fits):
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / "MATH224_Lecture9_MM_Cauchy_Data.csv").open("w", newline="") as f:
        writer = csv.writer(f); writer.writerow(["preset", "observation", "x"])
        for name, preset in presets.items():
            writer.writerows((name, i+1, value) for i,value in enumerate(preset["x"]))
    np.savetxt(folder / "MATH224_Lecture9_MM_Bridge_Data.csv", np.column_stack([X,y]), delimiter=",",
               header="intercept,x1,x2,x3,x4,y", comments="", fmt="%.17g")
    with (folder / "MATH224_Lecture9_MM_Cauchy_Results.csv").open("w", newline="") as f:
        writer=csv.writer(f); writer.writerow(["preset","start","kappa","mu","loglik","score","hessian","iterations","status","classification"])
        for name, start, kappa, fit in cauchy_runs:
            writer.writerow([name,start,kappa,fit["mu"],fit["loglik"],fit["score"],fit["hessian"],fit["iterations"],fit["status"],fit["classification"]])
    with (folder / "MATH224_Lecture9_MM_Bridge_Results.csv").open("w", newline="") as f:
        writer=csv.writer(f); writer.writerow(["method","alpha","lambda","epsilon","penalize_intercept","iterations","objective","gradient_infinity_norm","status",*['beta'+str(j+1) for j in range(X.shape[1])]])
        ols = np.linalg.lstsq(X,y,rcond=None)[0]
        writer.writerow(["true parameters","","","","","","","","",*beta_true])
        writer.writerow(["OLS","",0,"",False,0,float(.5*np.sum((X@ols-y)**2)),float(np.linalg.norm(X.T@(X@ols-y),np.inf)),"least-squares solve",*ols])
        for alpha,fit in bridge_fits.items():
            writer.writerow(["smoothed bridge" if alpha<2 else "ridge",alpha,10,.001,True,fit["iterations"],fit["objective"],fit["gradient_norm"],fit["status"],*fit["beta"]])
    payload = {"cauchy":presets, "bridge":{"X":X,"y":y,"beta_true":beta_true,"seed":1,"n":100,"p":5},
               "reference":{"bridge":{str(a):fit for a,fit in bridge_fits.items()},
                            "ols":np.linalg.lstsq(X,y,rcond=None)[0],
                            "cauchy":[{"preset":name,"start":start,"kappa":kappa,**fit} for name,start,kappa,fit in cauchy_runs],
                            "notes":{"bridge_objective":"RSS/2 + lambda/alpha * sum(mask*((beta^2+epsilon^2)^(alpha/2)-epsilon^alpha))",
                                     "lambda":10,"epsilon":.001,"penalize_intercept":True,"gradient_tolerance":1e-8,
                                     "randomness":"NumPy default_rng seeds; same seeds in R do not generate these data."}}}
    (folder / "demo_data.json").write_text(json.dumps(json_ready(payload),indent=2,allow_nan=False),encoding="utf-8")
    return payload


def make_figures(folder, presets, cauchy_runs, X, y, beta_true, bridge_fits, no_show=False):
    import matplotlib
    if no_show:
        matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    colors={1.0:"#d46912",1.5:"#7651b6",1.8:"#087f78",2.0:"#1855a6"}
    figures=[]
    x=presets["simulated"]["x"]; anchor=-2.0
    mu=np.linspace(-4.5,4.5,601)
    fig,ax=plt.subplots(figsize=(9,5))
    ax.plot(mu,[cauchy_loglik(z,x) for z in mu],color="#1855a6",lw=2.3,label="Actual log-likelihood")
    for kappa,col in [(1,"#d46912"),(2,"#7651b6")]:
        new=anchor+cauchy_score(anchor,x)/(2*kappa*len(x))
        ax.plot(mu,cauchy_minorizing_function(mu,anchor,x,kappa),color=col,ls="--",label=f"Touching lower bound, kappa={kappa}")
        ax.plot(new,cauchy_minorizing_function(new,anchor,x,kappa),"o",color=col)
    ax.plot(anchor,cauchy_loglik(anchor,x),"ko",label="Current iterate")
    ax.set(xlim=(-3.5,2),ylim=(cauchy_loglik(anchor,x)-150,max(cauchy_loglik(z,x) for z in mu)+8),
           xlabel="Location mu",ylabel="Log-likelihood / bounding function",title="Cauchy: maximize a touching lower bound")
    ax.legend(fontsize=9); ax.grid(alpha=.2); fig.tight_layout(); figures.append(("cauchy_lower_bounds",fig))
    fig,axes=plt.subplots(1,2,figsize=(11,4.5))
    for name,start,kappa,fit in cauchy_runs:
        if name=="simulated": axes[0].plot(fit["loglik_history"],label=f"kappa={kappa}, start={start:g}")
    axes[0].set(xlabel="MM update",ylabel="Log-likelihood",title="Ascent; a looser bound takes smaller steps")
    xx=presets["two_cluster"]["x"]; grid=np.linspace(-6,6,601)
    axes[1].plot(grid,[cauchy_loglik(z,xx) for z in grid],color="#1855a6",label="Symmetric two-cluster likelihood")
    for name,start,kappa,fit in cauchy_runs:
        if name=="two_cluster": axes[1].plot(fit["mu"],fit["loglik"],"o",ms=8,label=f"Start {start:g}: {fit['mu']:.3f}")
    axes[1].set(xlabel="Location mu",ylabel="Log-likelihood",title="A stationary point need not maximize")
    for ax in axes: ax.legend(fontsize=8); ax.grid(alpha=.2)
    fig.tight_layout();figures.append(("cauchy_runs",fig))
    ols=np.linalg.lstsq(X,y,rcond=None)[0]
    fig,ax=plt.subplots(figsize=(10,5))
    indices=np.arange(X.shape[1]); width=.125
    rows=[("True",beta_true,"#202f42"),("OLS",ols,"#8b98a8")]+[(f"alpha={a:g}",fit["beta"],colors[a]) for a,fit in bridge_fits.items()]
    for k,(label,beta,col) in enumerate(rows): ax.bar(indices+(k-2.5)*width,beta,width,color=col,label=label)
    ax.axhline(0,color="black",lw=.7);ax.set_xticks(indices,["beta1 (intercept)","beta2","beta3","beta4","beta5"])
    ax.set(ylabel="Coefficient",title="Bridge estimates: same lambda=10, epsilon=0.001; intercept penalized")
    ax.legend(ncol=3,fontsize=9);ax.grid(axis="y",alpha=.2);fig.tight_layout();figures.append(("bridge_coefficients",fig))
    fig,axes=plt.subplots(2,2,figsize=(10,7))
    for ax,(alpha,fit) in zip(axes.flat,bridge_fits.items()):
        ax.plot(fit["objective_history"],color=colors[alpha],marker="o" if fit["iterations"]<5 else None)
        ax.set(xlabel="MM update",ylabel="Own objective Q_B,epsilon",title=f"alpha={alpha:g}; {fit['iterations']} updates")
        if alpha==2:
            ax.set_xlim(0,1); ax.set_xticks([0,1])
            ax.text(.5,.76,"Ridge warm start already optimal",transform=ax.transAxes,ha="center",fontsize=9)
        ax.grid(alpha=.2)
    fig.suptitle("Compare descent within each panel: different alpha values define different objectives",fontsize=11)
    fig.tight_layout();figures.append(("bridge_objectives",fig))
    fig,axes=plt.subplots(1,2,figsize=(10,4.5))
    lower=min(float(y.min()),float((X@ols).min()))-.2;upper=max(float(y.max()),float((X@ols).max()))+.2
    for ax,alpha in zip(axes,[1.0,2.0]):
        ax.scatter(X@bridge_fits[alpha]["beta"],y,color=colors[alpha],alpha=.7,s=24,label=f"alpha={alpha:g}")
        ax.plot([lower,upper],[lower,upper],"k--",lw=1,label="Prediction = observation")
        ax.set(xlabel="Fitted value",ylabel="Observed y",title="Smoothed alpha=1 fit" if alpha==1 else "Ridge fit",xlim=(lower,upper),ylim=(lower,upper))
        ax.legend(fontsize=8);ax.grid(alpha=.2)
    fig.suptitle("Predictions from the same simulated data (training fit, not a test-set comparison)",fontsize=11)
    fig.tight_layout();figures.append(("bridge_predictions",fig))
    fig,axes=plt.subplots(1,3,figsize=(12,4.4))
    grid=np.linspace(-1,1,501); anchor=.35;eps=.001
    for ax,alpha in zip(axes,[1.0,1.5,2.0]):
        actual=((grid**2+eps**2)**(alpha/2)-eps**alpha)/alpha
        old=((anchor**2+eps**2)**(alpha/2)-eps**alpha)/alpha
        upper=old+.5*(anchor**2+eps**2)**(alpha/2-1)*(grid**2-anchor**2)
        ax.plot(grid,actual,color="#1855a6",label="Smoothed penalty / lambda")
        ax.plot(grid,upper,"--",color="#d46912",label="Touching upper quadratic")
        ax.plot(anchor,old,"ko",ms=5)
        ax.set(xlabel="One coefficient",ylabel="Penalty / bound",title=f"alpha={alpha:g}, anchor={anchor:g}");ax.grid(alpha=.2)
    axes[0].legend(fontsize=8);fig.tight_layout();figures.append(("bridge_penalty_bounds",fig))
    for stem,fig in figures: fig.savefig(folder / f"MATH224_Lecture9_MM_{stem}.png",dpi=160)
    if no_show: plt.close("all")
    else: plt.show()


def main(output_dir=".",no_show=False,no_plots=False):
    folder=Path(output_dir)
    presets=make_cauchy_presets();X,y,beta_true=make_bridge_data()
    cauchy_runs=[]
    for name,preset in presets.items():
        cauchy_runs.append((name,preset["start"],1.0,cauchy_mm(preset["x"],preset["start"])))
    cauchy_runs.append(("simulated",-2.0,2.0,cauchy_mm(presets["simulated"]["x"],-2,kappa=2)))
    for start in [-4.0,4.0]:
        cauchy_runs.append(("two_cluster",start,1.0,cauchy_mm(presets["two_cluster"]["x"],start)))
    bridge_fits={a:bridge_mm(X,y,alpha=a) for a in [1.0,1.5,1.8,2.0]}
    export_tables(folder,presets,cauchy_runs,X,y,beta_true,bridge_fits)
    checks=numerical_checks(presets,X,y,bridge_fits)
    lines=["MATH-224 Lecture 9 MM: reproducible numerical verification",""]
    lines.append("True beta (NumPy seed1): "+np.array2string(beta_true,precision=8))
    lines.append("OLS beta: "+np.array2string(np.linalg.lstsq(X,y,rcond=None)[0],precision=8))
    for name,start,kappa,fit in cauchy_runs:
        lines.append(f"Cauchy {name}, start={start:g}, kappa={kappa:g}: mu={fit['mu']:.10f}, ell={fit['loglik']:.10f}, score={fit['score']:.3e}, Hessian={fit['hessian']:.6f}, updates={fit['iterations']}; {fit['classification']}; {fit['status']}")
    for alpha,fit in bridge_fits.items():
        lines.append(f"Bridge alpha={alpha:g}: beta={np.array2string(fit['beta'],precision=8)}, Qeps={fit['objective']:.10f}, gradient_inf={fit['gradient_norm']:.3e}, updates={fit['iterations']}; {fit['status']}")
    lines.extend(["",*checks,"", "All bridge runs use lambda10, epsilon.001, and penalize the intercept.",
                  "The alpha1 objective is smoothed; its coefficients should not be described as exact LASSO zeros.",
                  "Same numeric seeds in R and NumPy do not imply the same simulated observations."])
    report="\n".join(lines)+"\n"
    (folder/"MATH224_Lecture9_MM_Verification.txt").write_text(report,encoding="utf-8")
    print(report)
    if not no_plots: make_figures(folder,presets,cauchy_runs,X,y,beta_true,bridge_fits,no_show=no_show)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", "--save-dir", dest="output_dir", default=".",
                        help="Directory for data, tables, checks, and PNG figures")
    parser.add_argument("--no-show",action="store_true",help="Save plots without opening windows")
    parser.add_argument("--no-plots",action="store_true",help="Write only data, tables, and the verification report")
    args=parser.parse_args()
    main(args.output_dir,args.no_show,args.no_plots)
