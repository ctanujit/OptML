# Publish the MATH-224 course book

The course book is ready to serve from the `docs/` folder of [ctanujit/OptML](https://github.com/ctanujit/OptML). Each lecture, tutorial and section has its own link. The HTML, figures, scripts and downloads are included in the ZIP.

## 1. Preview the book on Windows

In File Explorer, right-click the ZIP, choose **Extract All**, then open `docs/index.html` in Chrome, Edge or Firefox. Open a lecture, select a section, expand **View code**, and try a tutorial solution.

## 2. Push the files to OptML

1. Open GitHub Desktop and sign in. Choose **File → Clone repository**, select `ctanujit/OptML`, and click **Clone**. If you already have a clone, open it, choose the `main` branch and click **Fetch origin** or **Pull origin** as offered.
2. Choose **Repository → Show in Explorer**. This opens the repository root, beside its existing `Lectures/`, `Tutorials/` and `README.md`.
3. Open the extracted package in a second Explorer window. Copy `docs/`, `content/`, `tools/`, `course.json` and this guide into the repository root. Copy the entire `docs` folder so its `.nojekyll` file is included. The finished path should be `OptML/docs/index.html`.
4. In GitHub Desktop, review **Changes**, enter `Add MATH-224 course book` as the summary, click **Commit to main**, then **Push origin**.

## 3. Enable GitHub Pages

1. Open [OptML’s Pages settings](https://github.com/ctanujit/OptML/settings/pages).
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select **main** and **/docs**, then click **Save**.
4. When deployment finishes, return to **Settings → Pages**, click **Visit site**, and copy the address. You can follow the running deployment in the repository’s **Actions** tab.

The personal site uses `www.ctanujit.org`. With GitHub Pages’ inherited custom domain, the expected project address is `https://www.ctanujit.org/OptML/`. The default project address is `https://ctanujit.github.io/OptML/`. Use the address that **Visit site** opens. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Custom domains across repositories](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages#using-a-custom-domain-across-multiple-repositories)

## 4. Link the existing Teaching card

Open the teaching data in [ctanujit/ctanujit.github.io](https://github.com/ctanujit/ctanujit.github.io/blob/main/_data/teaching.yml) and click the pencil icon. Find `MATH 224 - Introduction to Optimization`. Its `url` currently points to `https://github.com/ctanujit/OptML`. Replace that value with the address copied from **Visit site** and commit the change. The Teaching page uses this field for the existing course card. After the personal site redeploys, open the MATH 224 card to verify the link. [Teaching page](https://www.ctanujit.org/teaching/)

## 5. Update the book next year

| To change | Edit |
| --- | --- |
| A lecture, example or tutorial solution | Its HTML fragment under `content/`, such as `content/lec10.html`. |
| A chapter’s position, menu label or description | Its entry in `course.json`. Keep existing paths and section IDs when students already have links to them. |
| A figure, dataset, or downloadable file | The corresponding file under `docs/assets/` or `docs/downloads/` and any link whose filename changed. |

The current book can be uploaded as supplied. To rebuild after editing text or navigation, install Python 3 and Pandoc, then run these commands from the repository root. On Windows, the `py` launcher selects Python 3. On macOS or Linux, use `python3` in its place.

```powershell
py -m pip install lxml
pandoc --version
py tools/build_book.py
```

The builder uses `tools/math_render.py` to prepare the mathematics. Preview `docs/index.html`, then commit and push the edited source and the regenerated `docs/` files. Subsequent pushes to `main` publish the updates through the same Pages setting.

## Running the Python examples

Students can read the book and use its interactive plots directly in their browser. To run the displayed or downloadable examples in a local Python environment, install the packages used across the course.

```powershell
py -m pip install numpy scipy matplotlib sympy scikit-learn cvxpy
```

For Tutorial 2, problems 3(b) and 4(b), save the linked `polynomial-practice.csv` in the directory where the example runs. The web solutions use that labeled practice sample. The original exercise and solution PDFs are available alongside the web versions.
