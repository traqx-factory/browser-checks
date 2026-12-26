# Wireframe Keeper browser checks

Public checks for [Wireframe Keeper](https://traqxuser.gumroad.com/l/wireframe-keeper), by TRAQX Software.

Wireframe Keeper is one HTML file. It opens wireframe projects on your own computer and saves them as pages, pictures and editable files. These checks open it in real browsers on Linux, Windows and Mac, with the network off, and confirm that:

- the page opens from disk with no errors and asks the internet for nothing
- a project, or a zip of a folder, loads and the zip downloads
- the zip unpacks with the computer's own tools
- its board pages, links, search and pictures work
- its Excalidraw files open in Excalidraw

All the wireframes are made up. This repository holds only the checks, not the tool. Made with AI help.

## Ledger Errands

`errands.mjs` does the same for [Ledger Errands](https://traqxuser.gumroad.com/l/ledger-errands): it runs the tool's four jobs, offline, on the made-up samples that come with it, then opens the draft emails with a separate mail reader (`eml.py`). The tool and its samples aren't in this repository either.

## Five more tools

`tools.yml` runs one of these at a time, in the same browsers, with made-up data and the network off:

- `notices.mjs`: [UK subscription notices](https://traqxuser.gumroad.com/l/uk-subscription-notices)
- `studio.mjs`: [Studio Mover](https://traqxuser.gumroad.com/l/studio-mover)
- `prices.mjs`: [Price Drop File Maker](https://traqxuser.gumroad.com/l/price-drop-file-maker)
- `tasks.mjs`: [Task List Keeper](https://traqxuser.gumroad.com/l/task-list-keeper)
- `places.mjs`: [Places Keeper](https://traqxuser.gumroad.com/l/places-keeper)

The tools aren't in this repository. We aren't connected with the companies whose services they work with.

## Workflow Keeper

`workflow-keeper.yml` checks Workflow Keeper, which turns exported Pipedream workflows into a Node project. `workflow.mjs` opens it offline in the same browsers with made-up exports. `workflow-docker.mjs` then builds the project's Docker image, sends it web requests and waits for a schedule. `workflow-page.mjs` tries the free tool on our website. The paid tool isn't in this repository.

## Guide pages

`guide-pages.yml` opens three of our guides and the list of closing dates at phone, tablet and computer width, tries their free tools and follows their links.

## Home page cards

`home-cards.yml` checks the home page cards that lead straight to Gumroad, and the inventory link on the rental income page, at phone, tablet and computer width.
