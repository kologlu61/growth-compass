<script>export let data;</script>
<ul>
{#each data.projects as p}<li>{p.name}</li>
{:else}<p>Henüz proje yok</p>
{/each}
</ul>
