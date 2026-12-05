<?php
class ProjectController extends AbstractController
{
    #[Route('/dashboard/projects', name: 'projects')]
    public function index(): Response { return $this->render('dashboard/projects.html.twig'); }
}
