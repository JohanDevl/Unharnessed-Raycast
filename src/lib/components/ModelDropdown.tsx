import { Form, Icon } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { listModels } from "@/lib/models";
import type { ModelInfo } from "@/lib/models";
import { DEFAULT_MODEL } from "@/lib/cli";
import { getSettings } from "@/lib/preferences";

type Props = Omit<Form.Dropdown.Props, "children" | "title">;

function byProvider(models: ModelInfo[]): Map<string, ModelInfo[]> {
  const groups = new Map<string, ModelInfo[]>();
  for (const model of models) groups.set(model.provider, [...(groups.get(model.provider) ?? []), model]);
  return groups;
}

/** The models Unharnessed can use now, grouped by provider, plus its own default. */
export function ModelDropdown(props: Props) {
  const { defaultModel } = getSettings();
  const {
    data: models = [],
    isLoading,
    error,
  } = useCachedPromise(listModels, [], {
    // The field's info text reports the failure: no toast over the form.
    onError: () => undefined,
  });
  // The Default Model preference stays selectable even when the list doesn't name it as provider/id.
  const preferenceListed = !defaultModel || models.some((model) => model.value === defaultModel);

  let info = "Models of the providers Unharnessed is logged in to (unharnessed model list).";
  if (error) info = `Could not list models: ${error.message}`;
  else if (!isLoading && models.length === 0) info = "No models: run unharnessed and use /login to add a provider.";

  return (
    <Form.Dropdown {...props} title="Model" isLoading={isLoading} info={info} filtering>
      <Form.Dropdown.Item value={DEFAULT_MODEL} title="Unharnessed Default" icon={Icon.Stars} />
      {!preferenceListed && defaultModel && (
        <Form.Dropdown.Section title="Preference">
          <Form.Dropdown.Item value={defaultModel} title={defaultModel} icon={Icon.Gear} />
        </Form.Dropdown.Section>
      )}
      {[...byProvider(models)].map(([provider, entries]) => (
        <Form.Dropdown.Section key={provider} title={provider}>
          {entries.map((model) => (
            <Form.Dropdown.Item
              key={model.value}
              value={model.value}
              title={model.id}
              keywords={[provider, model.value]}
            />
          ))}
        </Form.Dropdown.Section>
      ))}
    </Form.Dropdown>
  );
}
