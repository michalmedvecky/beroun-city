# Nasazení do Kubernetes

Demo běží jako jedna kopie s jedním svazkem. Adresa je `https://beroun.city`.

## Co cluster potřebuje

- řadič ingressu s HTTPS (soubory počítají s ingress-nginx a cert-managerem, viz poznámky v `ingress.yaml`),
- výchozí třídu úložiště, nebo její jméno doplněné v `storage.yaml`,
- záznam DNS `beroun.city` mířící na ingress.

## Postup

1. **Obraz.** V nastavení repozitáře na GitHubu přidej proměnnou `DEPLOY_ENABLED=true` (Settings, Secrets and variables, Actions, Variables). Workflow Nasazení pak po každé zelené kontrole na `main` nahraje obraz `ghcr.io/michalmedvecky/beroun-city` se značkami `latest` a otiskem commitu. Balíček v GHCR je zpočátku neveřejný: buď ho v jeho nastavení zveřejni (kód je stejně veřejný a obraz neobsahuje data ani tajné hodnoty), nebo vytvoř tajemství pro stahování a odkomentuj `imagePullSecrets` v `app.yaml`:

   ```sh
   kubectl -n beroun-city create secret docker-registry ghcr-pull \
     --docker-server=ghcr.io --docker-username=<login> --docker-password=<token s právem read:packages>
   ```

2. **Tajné hodnoty.** Nepatří do gitu ani do chatu. Vytvoř je přímo v clusteru:

   ```sh
   kubectl create namespace beroun-city
   kubectl -n beroun-city create secret generic demo-secrets \
     --from-literal=DEMO_ACCESS_CODE='<kód pro pozvané>' \
     --from-literal=PRESENTER_CODE='<kód přednášejícího>' \
     --from-literal=OPENAI_API_KEY='<klíč OpenAI>'
   ```

   Další nepovinné klíče (`GOLEMIO_API_KEY`, `HLIDAC_API_KEY`, `VAPID_*`) se přidávají stejně. Co která proměnná dělá, je v `.env.example`.

3. **Nasazení.**

   ```sh
   kubectl apply -k deploy/k8s
   kubectl -n beroun-city rollout status deploy/demo
   ```

   První start na prázdném svazku naplní demo smyšleným světem a trvá asi minutu.

4. **Kontrola zvenku.**

   ```sh
   pnpm check:closed --url https://beroun.city --code '<kód pro pozvané>'
   ```

## Převzatý obsah webu města

Soubory z jednorázového stažení (`news.json`, `calendar.json`, `pages.json`, `resolutions.json`, `board.json`, `museum.json`) patří na svazek do `/data/import/`, ne do obrazu a ne do gitu:

```sh
POD=$(kubectl -n beroun-city get pod -l app.kubernetes.io/name=beroun-demo -o name)
kubectl -n beroun-city cp ./import/. "${POD#pod/}":/data/import/
kubectl -n beroun-city exec "$POD" -- pnpm --silent reset
```

## Nová verze

```sh
kubectl -n beroun-city rollout restart deploy/demo        # značka latest
# nebo konkrétní commit:
kubectl -n beroun-city set image deploy/demo demo=ghcr.io/michalmedvecky/beroun-city:<otisk>
```

Při výměně je demo asi půl minuty nedostupné (jedna kopie, strategie Recreate).

## Záloha a obnova

```sh
kubectl -n beroun-city exec "$POD" -- pnpm --silent backup --out /data/backups
kubectl -n beroun-city cp "${POD#pod/}":/data/backups ./zalohy
```

Obnova a stěhování jinam: [docs/provoz.md](../../docs/provoz.md).

## Co je nezkoušené

Soubory prošly jen ověřením proti schématu Kubernetes (kubeconform), v žádném clusteru zatím neběžely. Jména třídy ingressu, vydavatele certifikátu a třídy úložiště jsou odhad a je třeba je srovnat s clusterem.
