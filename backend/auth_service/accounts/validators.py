import re

from django.core.exceptions import ValidationError


class LearnTEAPasswordValidator:
    """8+ caractères, une majuscule, une minuscule, un chiffre, un caractère spécial."""

    RULES = [
        (r".{8,}", "Au moins 8 caractères."),
        (r"[A-Z]", "Au moins une lettre majuscule."),
        (r"[a-z]", "Au moins une lettre minuscule."),
        (r"\d", "Au moins un chiffre."),
        (r"[^A-Za-z0-9]", "Au moins un caractère spécial."),
    ]

    def validate(self, password, user=None):
        errors = [msg for pattern, msg in self.RULES if not re.search(pattern, password)]
        if errors:
            raise ValidationError(errors, code="password_too_weak")

    def get_help_text(self):
        return "Minimum 8 caractères avec majuscule, minuscule, chiffre et caractère spécial."
