from django.contrib.auth.decorators import login_required
from django.shortcuts import render


@login_required
def project_list(request):
    return render(request, 'projects/list.html', {'projects': []})


@login_required
def project_create(request):
    return render(request, 'projects/create.html')
