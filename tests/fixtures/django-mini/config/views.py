from django.shortcuts import redirect, render


def signup(request):
    if request.method == 'POST':
        return redirect('projects:list')
    return render(request, 'signup.html')
