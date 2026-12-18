"""Glossary management."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Form, Request, Response

from app.api.dependencies import CsrfProtected, ReposDep, WorkspaceDep
from app.exceptions import NotFoundError
from app.schemas.knowledge import Glossary
from app.web.responses import mutation_response
from app.web.templating import render

router = APIRouter(prefix="/app/glossaries", tags=["glossaries"])


@router.get("")
async def list_glossaries(request: Request, workspace: WorkspaceDep, repos: ReposDep) -> Response:
    glossaries = await repos.glossaries.list_for_workspace(workspace.id)
    return render(request, "pages/app/glossaries.html", {"glossaries": glossaries})


@router.get("/new")
async def new_glossary(request: Request, workspace: WorkspaceDep, repos: ReposDep) -> Response:
    return render(request, "pages/app/glossary_new.html", {})


@router.post("")
async def create_glossary(
    request: Request,
    workspace: WorkspaceDep,
    repos: ReposDep,
    _csrf: CsrfProtected,
    name: Annotated[str, Form()],
    description: Annotated[str, Form()] = "",
) -> Response:
    glossary = await repos.glossaries.create(
        {
            "workspace": workspace.id,
            "name": name.strip()[:200],
            "description": description.strip()[:2000] or None,
            "enabled": True,
        }
    )
    return mutation_response(
        request,
        f"/app/glossaries/{glossary.id}",
        payload={"glossary": {"id": glossary.id, "name": glossary.name}},
    )


@router.get("/{glossary_id}")
async def glossary_detail(
    request: Request, glossary_id: str, workspace: WorkspaceDep, repos: ReposDep
) -> Response:
    glossary = await _owned(repos, workspace.id, glossary_id)
    terms = await repos.glossary_terms.list(filter=f'glossary = "{glossary.id}"')
    return render(request, "pages/app/glossary_detail.html", {"glossary": glossary, "terms": terms})


@router.post("/{glossary_id}/terms")
async def add_term(
    request: Request,
    glossary_id: str,
    workspace: WorkspaceDep,
    repos: ReposDep,
    _csrf: CsrfProtected,
    source_language: Annotated[str, Form()],
    target_language: Annotated[str, Form()],
    source_term: Annotated[str, Form()],
    target_term: Annotated[str, Form()],
    preferred: Annotated[str, Form()] = "",
    forbidden: Annotated[str, Form()] = "",
    notes: Annotated[str, Form()] = "",
) -> Response:
    glossary = await _owned(repos, workspace.id, glossary_id)
    term = await repos.glossary_terms.create(
        {
            "glossary": glossary.id,
            "source_language": source_language,
            "target_language": target_language,
            "source_term": source_term.strip()[:500],
            "target_term": target_term.strip()[:500],
            "preferred": bool(preferred),
            "forbidden": bool(forbidden),
            "notes": notes.strip()[:2000] or None,
        }
    )
    return mutation_response(
        request,
        f"/app/glossaries/{glossary.id}",
        payload={"term": _term_payload(term)},
    )


@router.post("/{glossary_id}/terms/{term_id}/delete")
async def delete_term(
    request: Request,
    glossary_id: str,
    term_id: str,
    workspace: WorkspaceDep,
    repos: ReposDep,
    _csrf: CsrfProtected,
) -> Response:
    glossary = await _owned(repos, workspace.id, glossary_id)
    term = await repos.glossary_terms.get(term_id)
    if term.glossary == glossary.id:
        await repos.glossary_terms.delete(term.id)
    return mutation_response(request, f"/app/glossaries/{glossary.id}")


async def _owned(repos: ReposDep, workspace_id: str, glossary_id: str) -> Glossary:
    glossary = await repos.glossaries.get(glossary_id)
    if glossary.workspace != workspace_id:
        raise NotFoundError("Glossary not found.")
    return glossary


def _term_payload(term: object) -> dict[str, object]:
    return {
        "id": getattr(term, "id", ""),
        "glossary": getattr(term, "glossary", ""),
        "source_language": getattr(term, "source_language", ""),
        "target_language": getattr(term, "target_language", ""),
        "source_term": getattr(term, "source_term", ""),
        "target_term": getattr(term, "target_term", ""),
        "preferred": bool(getattr(term, "preferred", False)),
        "forbidden": bool(getattr(term, "forbidden", False)),
    }
