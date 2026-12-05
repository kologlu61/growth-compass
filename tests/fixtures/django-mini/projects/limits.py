from django.core.exceptions import PermissionDenied


def assert_can_create(plan, count):
    if count >= plan.max_projects:
        raise PermissionDenied("Project limit reached")
