# Gestión de Productos — Aplicación CRUD

Aplicación web CRUD de gestión de productos construida con **Node.js + Express**, **PostgreSQL** y **HTML + CSS + JavaScript vanilla**, lista para ejecutarse con **Docker Compose** y desplegarse en **Kubernetes**.

---

## Estructura del proyecto

```text
.
├── src/
│   ├── server.js                  # Arranque del servidor HTTP y cierre ordenado (SIGTERM/SIGINT)
│   ├── app.js                     # Configuración de Express, archivos estáticos y /health
│   ├── db/
│   │   ├── pool.js                # Pool de conexiones PostgreSQL vía variables de entorno
│   │   └── init.js                # Creación automática de la tabla products con reintentos
│   ├── controllers/
│   │   └── productController.js   # Lógica y validaciones CRUD
│   └── routes/
│       └── productRoutes.js       # Rutas REST bajo /api/products
├── public/
│   ├── index.html                 # Interfaz web
│   ├── style.css                  # Estilos
│   └── app.js                     # Consumo de la API REST desde el navegador
├── k8s/
│   ├── namespace.yaml             # Namespace sistemasdist
│   ├── postgres-secret.yaml       # Credenciales de conexión a PostgreSQL
│   ├── postgres-service.yaml      # Service ClusterIP headless para el StatefulSet
│   ├── postgres-statefulset.yaml  # StatefulSet (1 réplica) + volumeClaimTemplates (PVC)
│   ├── app-deployment.yaml        # Deployment (2 réplicas iniciales) + probes /health
│   ├── app-service.yaml           # Service LoadBalancer (puerto 80 -> 3000)
│   ├── ingress.yaml               # Ingress ruta / -> app-service
│   └── hpa.yaml                   # HPA (min 2, max 5, métrica memory 70%)
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env.example
├── .gitignore
└── package.json
```

---

## Fase 1 — Ejecución local con Docker Compose

### Configuración y arranque

1. Copia el archivo de variables de entorno de ejemplo (si aún no existe `.env`):

   ```bash
   cp .env.example .env
   ```

2. Ajusta `DB_PASSWORD` en `.env`.

3. Construye y levanta la aplicación junto con PostgreSQL:

   ```bash
   docker compose up --build
   ```

4. Accede en el navegador:

   - Aplicación web: [http://localhost:3000](http://localhost:3000)
   - Health check: [http://localhost:3000/health](http://localhost:3000/health)

5. Para detener los contenedores conservando los datos en el volumen `postgres_data`:

   ```bash
   docker compose down
   ```

### API REST

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/health` | Verifica el estado de la app y la conexión a PostgreSQL |
| `GET` | `/api/products` | Lista todos los productos |
| `GET` | `/api/products/:id` | Obtiene un producto por su ID |
| `POST` | `/api/products` | Crea un nuevo producto |
| `PUT` | `/api/products/:id` | Actualiza un producto existente |
| `DELETE` | `/api/products/:id` | Elimina un producto |

---

## Fase 2 — Despliegue en Kubernetes

### 1. Arquitectura en Kubernetes

Todos los recursos se despliegan en el namespace `sistemasdist`:

```text
Usuario / Navegador
        │
        ├──► Ingress (app-ingress, "/") ──┐
        │                                 ▼
        └──► Service LoadBalancer (app-service:80 -> 3000)
                                          │
                                          ▼
                            Deployment (app-deployment)
                            2 a 5 Pods Node.js :3000
                            ▲             │
                            │             │ DB_HOST=postgres-service
                  HPA (app-hpa)           ▼
                  Métrica: memory    Service ClusterIP headless (postgres-service:5432)
                  (objetivo 70%)          │
                                          ▼
                            StatefulSet (postgres, 1 réplica)
                                          │
                                          ▼
                            PVC (postgres-data-postgres-0, 1Gi)
```

- **Secret (`postgres-secret`)**: centraliza `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD` tanto para el `StatefulSet` como para el `Deployment`.
- **StatefulSet + PVC (`postgres-statefulset.yaml`)**: mantiene identidad estable (`postgres-0`) y persistencia mediante `volumeClaimTemplates` montado en `/var/lib/postgresql/data` (usando `PGDATA=/var/lib/postgresql/data/pgdata`).
- **Deployment (`app-deployment.yaml`)**: arranca con `2` réplicas, define `readinessProbe` y `livenessProbe` sobre `GET /health` en el puerto `3000`, y solicita `128Mi` de memoria (`requests.memory`) para que el HPA por memoria pueda calcular el porcentaje de uso.

---

### 2. Cómo construir la imagen Docker (sin registry remoto)

El manifiesto `k8s/app-deployment.yaml` utiliza la imagen `productos-crud:1.0.0` con `imagePullPolicy: IfNotPresent`. Esto permite usar la imagen construida localmente sin necesidad de subirla a Docker Hub.

- **Con Minikube (opción A — daemon Docker de Minikube)**:

  ```bash
  eval $(minikube docker-env)
  docker build -t productos-crud:1.0.0 .
  ```

- **Con Minikube (opción B — construir localmente y cargar al cluster)**:

  ```bash
  docker build -t productos-crud:1.0.0 .
  minikube image load productos-crud:1.0.0
  ```

- **Con kind**:

  ```bash
  docker build -t productos-crud:1.0.0 .
  kind load docker-image productos-crud:1.0.0
  ```

- **Con Docker Desktop Kubernetes**:

  ```bash
  docker build -t productos-crud:1.0.0 .
  ```

*(Si ya probaste el proyecto con `docker compose`, también puedes etiquetar la imagen existente o reconstruir directamente con `docker build -t productos-crud:1.0.0 .`).*

---

### 3. Cómo desplegar en Kubernetes

1. Verifica tu contexto actual de `kubectl`:

   ```bash
   kubectl config current-context
   kubectl get nodes
   ```

2. **(Requisito para HPA e Ingress)** Verifica si **Metrics Server** e **Ingress Controller** están activos:

   ```bash
   kubectl top nodes
   kubectl get pods -A
   ```

   - Si `kubectl top nodes` falla porque no hay Metrics Server:
     - En **Minikube**:
       ```bash
       minikube addons enable metrics-server
       minikube addons enable ingress
       ```
     - En otros clusters (kind, k8s estándar, Docker Desktop):
       ```bash
       kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
       ```
       *(En entornos locales con certificados autofirmados, puede requerirse añadir `--kubelet-insecure-tls` en los argumentos del contenedor de `metrics-server`: `kubectl patch deployment metrics-server -n kube-system --type='json' -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'`).*

3. Revisa o ajusta la contraseña en `k8s/postgres-secret.yaml` antes de aplicar (opcional en pruebas locales).

4. Aplica todos los manifiestos en orden (o el directorio completo):

   ```bash
   kubectl apply -f k8s/namespace.yaml
   kubectl apply -f k8s/
   ```

---

### 4. Cómo verificar los recursos

```bash
kubectl get all -n sistemasdist
kubectl get deployments -n sistemasdist
kubectl get statefulsets -n sistemasdist
kubectl get svc -n sistemasdist
kubectl get ingress -n sistemasdist
kubectl get pvc -n sistemasdist
kubectl get hpa -n sistemasdist
kubectl top pods -n sistemasdist
```

Valores esperados:
- `postgres-0`: `1/1 Running`.
- `postgres-data-postgres-0` (PVC): estado `Bound`.
- `app-deployment`: `2/2` Pods `Running`.
- `app-service`: `TYPE=LoadBalancer`, puerto `80:3000`.
- `app-hpa`: `MINPODS=2`, `MAXPODS=5`, métrica `memory` (`.../70%`).

---

### 5. Cómo acceder a la aplicación

Dependiendo del cluster utilizado:

- **Minikube (Service LoadBalancer)**:
  ```bash
  minikube service app-service -n sistemasdist
  ```
  *(O en otra terminal `minikube tunnel` y acceder por la `EXTERNAL-IP` de `app-service` o por el `Ingress`).*

- **Docker Desktop / LoadBalancer con IP externa**:
  Consulta `kubectl get svc app-service -n sistemasdist` y abre `http://<EXTERNAL-IP>/` (en Docker Desktop suele ser `http://localhost/`).

- **Mediante Ingress**:
  Consulta `kubectl get ingress -n sistemasdist` y accede a `http://<ADDRESS>/`.

- **Alternativa universal (`port-forward`)**:
  ```bash
  kubectl port-forward -n sistemasdist svc/app-service 8080:80
  ```
  Luego abre [http://localhost:8080](http://localhost:8080) y verifica `/health` en [http://localhost:8080/health](http://localhost:8080/health).

#### Verificación rápida de `/health` y CRUD por CLI

```bash
curl http://localhost:8080/health
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Mouse Pro","descripcion":"Sensor óptico","precio":35.5,"cantidad":12,"categoria":"Periféricos"}'
curl http://localhost:8080/api/products
```

Para comprobar persistencia de PostgreSQL tras recrear el Pod:

```bash
kubectl delete pod postgres-0 -n sistemasdist
kubectl wait --for=condition=ready pod/postgres-0 -n sistemasdist --timeout=120s
curl http://localhost:8080/api/products
```

---

### 6. Cómo comprobar el HPA (escalamiento por memoria)

1. Verifica el estado inicial (debe mostrar 2 réplicas y métricas de memoria):

   ```bash
   kubectl get hpa -n sistemasdist -w
   ```

2. Para observar un escalamiento físico controlado por consumo de memoria sin modificar la aplicación, puedes ejecutar un pequeño script temporal dentro de uno de los Pods de la aplicación que asigne memoria en Node.js (o generar carga controlada). Por ejemplo:

   ```bash
   POD_NAME=$(kubectl get pods -n sistemasdist -l app=productos-app -o jsonpath='{.items[0].metadata.name}')
   kubectl exec -n sistemasdist "$POD_NAME" -- node -e "const a=[]; setInterval(() => { a.push(Buffer.alloc(10 * 1024 * 1024)); }, 500);"
   ```

   *(Ten en cuenta el `limit` de `256Mi`: si supera el límite el contenedor se reiniciará por OOMKill; para mantenerlo estable por encima del 70% de `128Mi` (~90Mi) y por debajo de `256Mi`, asigna un bloque fijo de ~110Mi durante 2 minutos:)*

   ```bash
   kubectl exec -n sistemasdist "$POD_NAME" -- node -e "const buf = Buffer.alloc(110 * 1024 * 1024, 1); console.log('Memoria asignada:', buf.length); setTimeout(() => {}, 120000);"
   ```

3. En otra terminal observa cómo sube el uso de memoria y el HPA escala `app-deployment` de `2` hasta un máximo de `5` réplicas:

   ```bash
   kubectl get hpa app-hpa -n sistemasdist -w
   kubectl get pods -n sistemasdist -l app=productos-app -w
   ```

---

### 7. Cómo eliminar el despliegue

Para eliminar todos los recursos creados en el namespace `sistemasdist`:

```bash
kubectl delete -f k8s/
```

*(Si también deseas asegurarte de que no quede el PVC retenido en el cluster, puedes borrar explícitamente el namespace con `kubectl delete namespace sistemasdist`).*
