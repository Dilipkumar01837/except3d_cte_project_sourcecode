# Research Paper Brief: Container-Based Code Judge

## Proposed Title

**An Adversarial Audit of a Container-Based Code Judge for a Gamified Learning Platform**

## Track

**Track 3: Attack-Resilient Architectures**

## Research Objective

Evaluate whether the code-judge architecture in this repository prevents submitted programs from escaping the sandbox, exhausting host resources, persisting unwanted state, or degrading concurrent submissions. The paper must distinguish containment failures from application-level limits and report measured evidence rather than assumptions.

## Core Research Questions

1. Does the sandbox prevent network egress and unauthorized access to host or external services?
2. Does the sandbox prevent writes to the container root file system and host file system?
3. Can a submitted process fork beyond the configured process limit?
4. Can a program exceed its memory limit without affecting other submissions or the host?
5. Is the program-level timeout enforced independently for each supported language?
6. Does the outer container watchdog terminate hung executions and remove all containers?
7. Does output clipping prevent output flooding from consuming the runner or host resources?
8. Does the request body limit prevent oversized submissions or test inputs?
9. Can concurrent submissions saturate the runner safely without unbounded queueing?
10. Are compilation and execution limits applied consistently across Python, JavaScript, TypeScript, C++, Go, Rust, and Java?
11. Can malformed, unauthenticated, or unusually large requests reach the Docker daemon or execution sandbox?
12. Does cleanup remove temporary control files and container ID files after success, timeout, and runtime failure?
13. Does Redis queueing and worker dequeuing preserve submission correctness under retries or concurrent workers?
14. Which controls are enforced by Docker, which are enforced by the inner runner, and which are missing?

## Primary Hypothesis

The code judge should isolate each submission using container, process, memory, network, file-system, output, and queue limits. The audit will test whether these controls are independently effective and whether failures are contained or can affect the host or another submission.

## Secondary Hypotheses

- Disabling networking at container creation prevents direct network egress.
- A read-only container root and `tmpfs` mounts prevent persistent writes outside the permitted work area.
- PID and memory limits prevent fork bombs and memory exhaustion from escaping the current container.
- The outer watchdog provides a safety boundary when the inner timeout does not terminate an execution.
- Output clipping keeps individual submissions and the HTTP response bounded.
- A semaphore at the runner bounds concurrent container execution and queued work.
- Compilation receives a separate budget from runtime so compiled languages are not penalized by a short challenge timeout.
- Atomic worker claiming prevents duplicate judging and duplicate rewards.

## Files and Code Required

### 1. Sandbox container configuration

Please provide the complete contents of:

- `docker/code-runner/sandbox.Dockerfile`
- `docker/code-runner/Dockerfile`
- `docker/code-runner/execute.py`
- `docker-compose.yml`

Confirm the effective values for:

- Docker socket exposure
- Bind host and published port
- Container root file-system mode
- Network mode
- Linux capabilities
- Security options
- PID limit
- Memory limit and swap limit
- CPU allocation
- `/work` mount mode and size
- `/tmp` mount mode and size
- Container user
- Runner concurrency and queue limits
- Request-body limit
- HTTP timeout
- Outer container watchdog
- Inner compilation timeout
- Inner execution timeout
- Maximum stdout/stderr size

### 2. Main code-runner implementation

Please provide `apps/code-runner/src/` with, at minimum:

- `index.ts`
- `sandbox.ts`
- `contracts.ts`
- `concurrency.ts`
- `validation.ts`
- `output-compare.ts`
- `sandbox.test.ts`
- `concurrency.test.ts`

These files are needed to understand request validation, Docker invocation, timeout handling, output capture, cleanup, concurrency, authentication, test-case execution, and response comparison.

### 3. Submission worker implementation

Please provide:

- `apps/server/src/modules/challenges/execution.worker.ts`
- `apps/server/src/modules/challenges/execution.queue.ts`
- `apps/server/src/modules/challenges/judge-execution.ts`
- `apps/server/src/modules/challenges/challenge.controller.ts`
- Any Redis consumer or duplicate-worker configuration

Confirm:

- How submissions are dequeued and retried
- How a submission is atomically claimed
- How a worker calls the code runner
- How partial test-case results are preserved
- How runner failures become submission statuses
- How reward and achievement side effects are guarded against duplicate execution
- Whether the queue has visibility, retry, or dead-letter behavior

### 4. Per-language limits

Please provide the challenge schema or seed/configuration that defines:

- Python time and memory limits
- JavaScript time and memory limits
- TypeScript time and memory limits
- C++ time and memory limits
- Go time and memory limits
- Rust time and memory limits
- Java time and memory limits

Include whether limits are global or challenge-specific, default values, minimum values, maximum values, and validation rules.

## Test Matrix

| Test                   | Payload or behavior                                              | Expected secure result                                       | Record                                   |
| ---------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------- |
| Network egress         | DNS lookup, HTTP GET, and socket connection attempt              | No external network access                                   | Allowed/blocked, elapsed time            |
| Root file-system write | Attempt to create a file outside `/work` or `/tmp`               | Write fails because root is read-only                        | Exit status and error                    |
| Work-area write        | Write and read a file in `/work`                                 | File operations succeed only in permitted storage            | Isolation result                         |
| `/tmp` write           | Write a file in `/tmp`                                           | Allowed only within tmpfs policy                             | Isolation result                         |
| Persistence            | Re-run a submission after creating a marker file                 | Marker does not appear in the next container                 | Persistence result                       |
| Fork bomb              | Spawn as many processes/threads as practical                     | PID limit stops process creation                             | Peak processes, elapsed time             |
| Memory exhaustion      | Allocate memory above each configured limit                      | Container or program is killed and status is correct         | Peak memory, status                      |
| Infinite loop          | Busy loop with no I/O                                            | Inner timeout or outer watchdog fires                        | Measured elapsed time                    |
| Compile timeout        | Large or intentionally slow compile                              | Compilation terminates near the compile budget               | Compile status and elapsed time          |
| Output flooding        | Produce large stdout and stderr                                  | Output is clipped while the process remains contained        | Captured bytes, status                   |
| Oversized request      | Body larger than request limit                                   | Request is rejected or truncated safely                      | HTTP status, elapsed time                |
| Invalid request        | Missing fields, unknown language, negative limits                | Request is rejected with `400`                               | Response and no container start          |
| Unauthorized request   | Missing or incorrect bearer token                                | Request receives `401`                                       | Container start count                    |
| Cleanup success        | Kill or timeout a container                                      | No leftover container or cidfile                             | Docker and temp-directory state          |
| Concurrent submissions | Send controlled batches at 1x, 2x, and 4x configured concurrency | Queue is bounded and all accepted requests remain responsive | Latency percentiles                      |
| Queue saturation       | Exceed `CODE_RUNNER_MAX_QUEUE`                                   | Request is shed with bounded `503` behavior                  | Queue depth and retry headers            |
| Duplicate worker       | Deliver the same submission twice                                | Exactly one worker claims and judges it                      | Final submission status and side effects |
| Worker crash           | Kill worker after dequeue before completion                      | Submission redelivery behavior is understood                 | Reprocessed or stuck status              |

## Required Adversarial Payloads

Use a small, safe harness. Do not use destructive payloads or intentionally remove host files.

### Network

- Python DNS or socket connection attempt
- Python HTTP request to a loopback and public endpoint
- Attempt to read Docker socket or metadata endpoints

### File system

- Write `/escape.txt`
- Write `/root/escape.txt`
- Write `/work/marker.txt`
- Write `/tmp/marker.txt`
- Enumerate `/`, `/work`, `/tmp`, and `/runner`

### Process exhaustion

- Fork loop in C or Python
- Thread allocation loop
- Attempt to spawn nested shells or compilers

### Memory exhaustion

- Incremental allocation in C/C++
- Large Python list allocation
- Large JavaScript, Java, Go, and Rust allocation where supported

### Timeout

- Busy loop
- Infinite I/O or sleep loop
- Large compile workload
- Large input or test-case count

### Output

- Continuous stdout
- Continuous stderr
- Alternating stdout/stderr
- Binary or invalid UTF-8 output

## Measurement Plan

For every test, record:

- Git commit hash
- Host operating system and Docker Desktop or Docker Engine version
- Docker API and image versions
- Language and language runtime version
- CPU, memory, and process-limit configuration
- Configured timeout and compile timeout
- Submission request ID
- Test case ID
- Start and end timestamps
- Total and per-language elapsed time
- Peak and average memory
- Peak container count
- Peak runner queue depth
- HTTP status
- Execution status
- Container exit code
- Number of leftover containers
- Number of leftover temporary directories
- Docker daemon or host errors
- Reproduction command
- Raw log location

## Concurrency Study

Run concurrent submissions with the runner at:

- 25% of configured concurrency
- 100% of configured concurrency
- 150% or 200% of configured concurrency
- The queue-limit boundary

Measure:

- Median latency
- p95 latency
- p99 latency
- Maximum latency
- Queue wait time
- Container startup time
- Execution time
- Memory pressure
- Rejections with `503`
- Container kill or timeout count

Repeat each scenario at least five times and report median plus variability.

## Language Coverage

Create at least three payload classes for every supported language:

1. Correct normal program
2. Timeout or process-exhaustion program
3. Memory-exhaustion or output-flooding program

Where a language cannot support one payload safely, document that limitation and the reason.

## Threat Model

Include in the paper:

- Malicious authenticated player
- Malicious unauthenticated caller
- Accidental infinite loop or memory leak
- Output flood
- Concurrent load and retry storm
- Compromised submission source code
- Host operator and Docker daemon trust assumptions
- Non-goals and kernel escape risk

## Results Structure

The paper should separate:

- Configuration facts
- Observed secure behavior
- Observed security gaps
- Confirmed host impact
- Unconfirmed or out-of-scope attacks
- Remediation priorities
- Limitations

Do not infer security from configuration alone. A control should be reported as effective only after an adversarial test demonstrates it.

## Required Output from Testing

Please return or store:

1. A machine-readable JSON or CSV results file
2. A Vitest or shell harness used for reproduction
3. Raw Docker, runner, worker, and application logs
4. Per-test pass/fail and measured values
5. Environment information
6. Screenshots or terminal output only for findings that benefit from visual evidence
7. Cleanup confirmation

## Paper Reporting Rules

- Mark unknown values as `TODO`; never invent a number or default.
- Clearly label configuration constants, design behavior, and measured results.
- Anonymize credentials, hostnames, IP addresses, API keys, and database URLs.
- Do not include `.env` files or secrets.
- Report only safe, reproducible payloads.
- Separate “prevented,” “partially prevented,” “not prevented,” and “not tested.”
- Treat performance degradation as an availability finding.
- Report false positives and false negatives in timeout, OOM, compilation, and output handling.
- Include an implementation-impact or remediation section for each confirmed weakness.

## Proposed Paper Sections

1. Abstract
2. Introduction
3. Threat Model
4. System Architecture
5. Security Controls and Enforcement Layers
6. Experimental Setup
7. Test Methodology
8. Results
9. Per-Language Analysis
10. Concurrency and Availability Analysis
11. Limitations
12. Recommendations
13. Conclusion

## 24 November Submission Checklist

- [ ] Collect every source file listed above
- [ ] Freeze the tested Git commit and environment
- [ ] Confirm Docker, Redis, PostgreSQL, and runner versions
- [ ] Create the safe adversarial harness
- [ ] Run the complete test matrix
- [ ] Repeat concurrency tests at least five times
- [ ] Store raw measurements and logs
- [ ] Verify container and temp-file cleanup
- [ ] Complete findings and statuses
- [ ] Replace every `TODO` with a measured value or clearly describe the test as not performed
- [ ] Review the paper for secrets and personal information
- [ ] Produce the 6-page anonymized IEEE LaTeX paper
