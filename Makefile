# .env is read by the project itself (rsvp_rules/config.py), so python and
# make see the same settings.
PYTHON := .venv/bin/python
MANAGE := $(PYTHON) manage.py

.PHONY: help venv install setup run check lint migrate makemigrations check-migrations \
	account seed reset-demo shell test test-py test-browser verify railway-plan railway-apply clean

help:
	@echo "Setup"
	@echo "  make setup             Create .env and .venv, install, migrate"
	@echo "  make install           Install dependencies"
	@echo ""
	@echo "Server and data"
	@echo "  make run [PORT=8000]   Dev server, reachable from phones on the same network"
	@echo "  make migrate           Apply migrations"
	@echo "  make makemigrations    Create migrations"
	@echo "  make account           Create a login for the hosts' pages"
	@echo "  make seed              Add made-up replies and cards"
	@echo "  make reset-demo        Replace ALL local replies with made-up ones"
	@echo "  make shell             Django shell"
	@echo ""
	@echo "Checks"
	@echo "  make test              Python tests, then the browser tests"
	@echo "  make test-py           Python tests only"
	@echo "  make test-browser      Browser tests only (npm install first)"
	@echo "  make lint              ruff"
	@echo "  make check             Django system checks"
	@echo "  make check-migrations  Models and migrations agree?"
	@echo "  make verify            All of the above"
	@echo ""
	@echo "Railway"
	@echo "  make railway-plan      Preview .railway/railway.py"
	@echo "  make railway-apply     Write it to the service"
	@echo ""
	@echo "  make clean             Remove caches"

venv: $(PYTHON)

$(PYTHON):
	python3 -m venv .venv

install: venv
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install -e ".[dev]"

.env:
	cp .env.example .env

setup: .env install migrate

PORT ?= 8000
run:
	$(MANAGE) runserver 0.0.0.0:$(PORT)

check:
	$(MANAGE) check

lint:
	$(PYTHON) -m ruff check .

migrate:
	$(MANAGE) migrate

makemigrations:
	$(MANAGE) makemigrations

check-migrations:
	$(MANAGE) makemigrations --check --dry-run

account:
	$(MANAGE) createsuperuser

seed:
	$(MANAGE) seed_demo

reset-demo:
	$(MANAGE) seed_demo --reset

shell:
	$(MANAGE) shell

test: test-py test-browser

test-py:
	$(PYTHON) -m pytest

test-browser:
	PYTHON=$(abspath $(PYTHON)) npm test

verify: lint check check-migrations test

railway-plan:
	railway config plan

railway-apply:
	railway config apply

clean:
	find . -name "__pycache__" -type d -not -path "./.venv/*" -prune -exec rm -rf {} +
	rm -rf .pytest_cache .ruff_cache *.egg-info
